using System.Runtime.InteropServices;
using System.Text;
using System.Text.Json;
using NAudio.Wave;
using SherpaOnnx;
using Vosk;

namespace VesperVoice;

internal static class Program
{
    private static readonly object OutputLock = new();
    private const string SpeechFolder = "Models/vits-piper-ru_RU-irina-medium";
    private const string RecognitionFolder = "Models/vosk-model-small-ru-0.22";
    private static readonly Lazy<OfflineTts> Voice = new(CreateVoice);
    private static readonly Lazy<Model> Russian = new(() => new Model(RecognitionFolder));
    private static WaveInEvent? microphone;
    private static readonly SemaphoreSlim VoiceLock = new(1);
    private static int playbackId;

    private static OfflineTts CreateVoice()
    {
        var config = new OfflineTtsConfig();
        config.Model.Vits.Model = SpeechFolder + "/ru_RU-irina-medium.onnx";
        config.Model.Vits.Tokens = SpeechFolder + "/tokens.txt";
        config.Model.Vits.DataDir = SpeechFolder + "/espeak-ng-data";
        config.Model.NumThreads = 3;
        return new OfflineTts(config);
    }

    private static void Send(object message)
    {
        lock (OutputLock)
        {
            Console.WriteLine(JsonSerializer.Serialize(message));
            Console.Out.Flush();
        }
    }

    private static string Result(string json)
    {
        using var doc = JsonDocument.Parse(json);
        return doc.RootElement.GetProperty("text").GetString() ?? "";
    }

    private static void CheckVoice(string? file)
    {
        using WaveStream reader = file == null ? TestSpeech() : new WaveFileReader(file);
        using var resampled = new WaveFormatConversionStream(new WaveFormat(16000, 16, 1), reader);
        using var decoder = new VoskRecognizer(Russian.Value, 16000);
        var buffer = new byte[4000];
        var words = new List<string>();
        int count;
        while ((count = resampled.Read(buffer, 0, buffer.Length)) > 0)
        {
            if (decoder.AcceptWaveform(buffer, count)) words.Add(Result(decoder.Result()));
        }
        words.Add(Result(decoder.FinalResult()));
        Send(new { sampleRate = reader.WaveFormat.SampleRate, words });
    }

    private static WaveStream TestSpeech()
    {
        var audio = Voice.Value.Generate("Открой калькулятор. Который сейчас час?", 1, 0);
        return new RawSourceWaveStream(new MemoryStream(ConvertPcm(audio.Samples)),
            new WaveFormat(audio.SampleRate, 16, 1));
    }

    private static byte[] ConvertPcm(float[] samples)
    {
        var pcm = new short[samples.Length];
        for (int i = 0; i < samples.Length; i++)
            pcm[i] = (short)(Math.Clamp(samples[i], -1, 1) * short.MaxValue);
        return MemoryMarshal.AsBytes(pcm.AsSpan()).ToArray();
    }

    private static async Task Synthesize(string text, int id, float speed)
    {
        await VoiceLock.WaitAsync();
        try
        {
            if (id != Volatile.Read(ref playbackId)) return;
            var audio = Voice.Value.Generate(text, speed, 0);
            if (id != Volatile.Read(ref playbackId)) return;
            var data = ConvertPcm(audio.Samples);
            using var stream = new MemoryStream();
            using (var wav = new WaveFileWriter(stream, new WaveFormat(audio.SampleRate, 16, 1)))
                wav.Write(data, 0, data.Length);
            Send(new { type = "audio", id, wave = stream.ToArray() });
        }
        catch (Exception ex) { Send(new { type = "error", source = "tts", error = ex.Message }); }
        finally { VoiceLock.Release(); }
    }

    private static void StopRecording()
    {
        var current = Interlocked.Exchange(ref microphone, null);
        current?.StopRecording();
    }

    private static void StartRecording(int id)
    {
        StopRecording();
        if (WaveIn.DeviceCount < 1) throw new InvalidOperationException("Микрофон не найден");
        var decoder = new VoskRecognizer(Russian.Value, 16000);
        var input = new WaveInEvent { WaveFormat = new WaveFormat(16000, 16, 1), BufferMilliseconds = 80 };
        input.DataAvailable += (_, evt) =>
        {
            if (microphone != input) return;
            if (decoder.AcceptWaveform(evt.Buffer, evt.BytesRecorded))
            {
                var text = Result(decoder.Result());
                if (text.Length > 0) Send(new { type = "heard", id, text });
            }
        };
        input.RecordingStopped += (_, evt) =>
        {
            Interlocked.CompareExchange(ref microphone, null, input);
            decoder.Dispose();
            input.Dispose();
            if (evt.Exception != null)
                Send(new { type = "error", source = "mic", id, error = evt.Exception.Message });
        };
        try
        {
            microphone = input;
            input.StartRecording();
            Send(new { type = "listening", id });
        }
        catch
        {
            microphone = null;
            input.Dispose();
            decoder.Dispose();
            throw;
        }
    }

    [DllImport("user32.dll")]
    private static extern void keybd_event(byte key, byte scan, uint flags, UIntPtr extra);

    private static void MediaKey(string name)
    {
        byte key = name switch
        {
            "play" => 0xB3, "next" => 0xB0, "prev" => 0xB1, "mute" => 0xAD,
            "up" => 0xAF, "down" => 0xAE, _ => throw new ArgumentException("Неизвестная клавиша")
        };
        for (int i = 0; i < (name is "up" or "down" ? 5 : 1); i++)
        {
            keybd_event(key, 0, 0, UIntPtr.Zero);
            keybd_event(key, 0, 2, UIntPtr.Zero);
        }
    }

    public static void Main(string[] args)
    {
        Console.InputEncoding = new UTF8Encoding(false);
        Console.OutputEncoding = new UTF8Encoding(false);
        Vosk.Vosk.SetLogLevel(-1);
        if (args.FirstOrDefault() == "--check") { CheckVoice(args.ElementAtOrDefault(1)); return; }
        Send(new { type = "ready" });
        while (Console.ReadLine() is { } line)
        {
            try
            {
                using var packet = JsonDocument.Parse(line);
                var cmd = packet.RootElement;
                var id = cmd.TryGetProperty("id", out var value) ? value.GetInt32() : 0;
                switch (cmd.GetProperty("op").GetString())
                {
                    case "speak":
                        Volatile.Write(ref playbackId, id);
                        var text = cmd.GetProperty("text").GetString()!;
                        var speed = Math.Clamp(cmd.GetProperty("speed").GetSingle(), 0.7f, 1.4f);
                        _ = Task.Run(() => Synthesize(text, id, speed));
                        break;
                    case "silence": Volatile.Write(ref playbackId, -1); break;
                    case "listen": StartRecording(id); break;
                    case "stop": StopRecording(); break;
                    case "media": MediaKey(cmd.GetProperty("key").GetString()!); break;
                }
            }
            catch (Exception ex) { Send(new { type = "error", source = "mic", error = ex.Message }); }
        }
        StopRecording();
    }
}

