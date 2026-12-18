; Vesper 4.0 — installer source for Inno Setup 6.7.4+
; Build: ISCC.exe Vesper.iss

#define MyAppName "Vesper"
#define MyDisplayName "Vesper 4.0 — Крул"
#define MyAppVersion "4.0.0"
#define MyAppPublisher "Vesper"
#define MyAppExe "Vesper\Vesper.exe"
#define MyAppIcon "Vesper\Krul.ico"
#define OllamaVersion "0.40.24"
#define OllamaSetupUrl "https://github.com/ollama/ollama/releases/download/v0.40.24/OllamaSetup.exe"
#define OllamaSetupSha256 "6de987ad5e448e57c198ced2e08bdbae612c622689590c9211cdae5ce350e3bb"
#define OllamaModel "qwen3.5:4b"
#define MarkerKey "Software\VesperCompanion"
#define AutoRunKey "Software\Microsoft\Windows\CurrentVersion\Run"
#define AutoRunValue "Krul.Vesper.Companion"

[Setup]
AppId={{E919EA9C-256F-454F-A276-C9A2C65E3D91}
AppName={#MyDisplayName}
AppVersion={#MyAppVersion}
AppVerName={#MyDisplayName}
AppPublisher={#MyAppPublisher}
VersionInfoVersion={#MyAppVersion}.0
VersionInfoProductName={#MyAppName}
VersionInfoProductVersion={#MyAppVersion}
VersionInfoDescription=Vesper 4.0 installer for Windows x64
VersionInfoCompany={#MyAppPublisher}
DefaultDirName={localappdata}\Programs\{#MyAppName}
DefaultGroupName={#MyAppName}
DisableProgramGroupPage=yes
DisableStartupPrompt=yes
PrivilegesRequired=lowest
PrivilegesRequiredOverridesAllowed=dialog
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=dist
OutputBaseFilename=Vesper-4.0-Setup-x64
SetupIconFile=stage\Vesper\Krul.ico
UninstallDisplayIcon={app}\{#MyAppIcon}
UninstallDisplayName={#MyDisplayName}
WizardStyle=modern
Compression=lzma2/max
SolidCompression=yes
CompressionThreads=auto
LZMAUseSeparateProcess=yes
CloseApplications=yes
RestartApplications=no
AllowNoIcons=yes
SetupLogging=yes
ShowLanguageDialog=no
LanguageDetectionMethod=none
UsePreviousAppDir=yes
UsePreviousGroup=yes
UsePreviousTasks=yes

[Languages]
Name: "russian"; MessagesFile: "compiler:Languages\Russian.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"; Flags: checkedonce

[Files]
; Full release kit: application, runtime models/voices, documentation, assets and sources.
Source: "stage\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
; Helper used after files are installed and (optionally) during uninstall.
Source: "Ensure-Model.ps1"; DestDir: "{app}\VesperSetupTools"; Flags: ignoreversion

[Icons]
Name: "{group}\Vesper"; Filename: "{app}\{#MyAppExe}"; WorkingDir: "{app}\Vesper"; IconFilename: "{app}\{#MyAppIcon}"
Name: "{group}\Удалить Vesper"; Filename: "{uninstallexe}"; Comment: "Удалить Vesper с компьютера"
Name: "{autodesktop}\Vesper"; Filename: "{app}\{#MyAppExe}"; WorkingDir: "{app}\Vesper"; IconFilename: "{app}\{#MyAppIcon}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExe}"; Description: "Запустить Vesper"; WorkingDir: "{app}\Vesper"; Flags: nowait postinstall skipifsilent

[Registry]
Root: HKCU; Subkey: "{#MarkerKey}"; ValueType: string; ValueName: "InstallDir"; ValueData: "{app}"; Flags: uninsdeletekey

[UninstallDelete]
Type: filesandordirs; Name: "{app}"

[Code]
var
  DownloadPage: TDownloadWizardPage;
  NeedOllamaSetup: Boolean;
  OllamaDownloaded: Boolean;
  OllamaInstalledByUs: Boolean;
  ModelInstalledByUs: Boolean;
  ModelReady: Boolean;
  DependencyFailure: String;
  RemoveUserDataOption: Boolean;
  RemoveModelOption: Boolean;
  RemoveOllamaOption: Boolean;

function HasSwitch(const Value: String): Boolean;
var
  I: Integer;
begin
  Result := False;
  for I := 1 to ParamCount do
    if UpperCase(ParamStr(I)) = UpperCase(Value) then
    begin
      Result := True;
      Exit;
    end;
end;

function PowerShellPath(): String;
begin
  Result := ExpandConstant('{win}\System32\WindowsPowerShell\v1.0\powershell.exe');
  if not FileExists(Result) then
    Result := ExpandConstant('{win}\Sysnative\WindowsPowerShell\v1.0\powershell.exe');
end;

function FindOllama(): String;
var
  Candidate, PathValue, Item: String;
  P: Integer;
begin
  Result := '';
  Candidate := ExpandConstant('{localappdata}\Programs\Ollama\ollama.exe');
  if FileExists(Candidate) then
  begin
    Result := Candidate;
    Exit;
  end;
  Candidate := ExpandConstant('{pf}\Ollama\ollama.exe');
  if FileExists(Candidate) then
  begin
    Result := Candidate;
    Exit;
  end;

  PathValue := GetEnv('PATH');
  while PathValue <> '' do
  begin
    P := Pos(';', PathValue);
    if P > 0 then
    begin
      Item := Copy(PathValue, 1, P - 1);
      Delete(PathValue, 1, P);
    end
    else
    begin
      Item := PathValue;
      PathValue := '';
    end;
    Item := RemoveQuotes(Item);
    if Item <> '' then
    begin
      Candidate := AddBackslash(Item) + 'ollama.exe';
      if FileExists(Candidate) then
      begin
        Result := Candidate;
        Exit;
      end;
    end;
  end;
end;

procedure InitializeWizard;
begin
  DownloadPage := CreateDownloadPage(SetupMessage(msgWizardPreparing),
    SetupMessage(msgPreparingDesc), nil);
  DownloadPage.ShowBaseNameInsteadOfUrl := True;
  OllamaDownloaded := False;
  NeedOllamaSetup := FindOllama() = '';
  if NeedOllamaSetup then
    Log('Ollama is not installed. The official setup will be downloaded after Ready.')
  else
    Log('Ollama found: ' + FindOllama());
end;

function NextButtonClick(CurPageID: Integer): Boolean;
var
  ErrorText: String;
begin
  Result := True;
  if (CurPageID = wpReady) and NeedOllamaSetup and (not OllamaDownloaded) then
  begin
    DownloadPage.Clear;
    DownloadPage.Add('{#OllamaSetupUrl}', 'OllamaSetup.exe', '{#OllamaSetupSha256}');
    DownloadPage.Show;
    try
      try
        DownloadPage.Download;
        OllamaDownloaded := True;
      except
        Result := False;
        if not DownloadPage.AbortedByUser then
        begin
          ErrorText := 'Не удалось скачать официальный установщик Ollama ' + '{#OllamaVersion}' + '.' +
            Chr(13) + Chr(10) + Chr(13) + Chr(10) + GetExceptionMessage +
            Chr(13) + Chr(10) + Chr(13) + Chr(10) + 'Проверьте подключение к интернету и нажмите «Далее» ещё раз для повтора. Установка пока ничего не изменила.';
          MsgBox(ErrorText, mbCriticalError, MB_OK);
        end;
      end;
    finally
      DownloadPage.Hide;
    end;
  end;
end;

function InstallOllamaIfNeeded(): Boolean;
var
  SetupPath, ExePath: String;
  ResultCode, I: Integer;
begin
  Result := True;
  if not NeedOllamaSetup then
    Exit;

  SetupPath := ExpandConstant('{tmp}\OllamaSetup.exe');
  if not FileExists(SetupPath) then
  begin
    DependencyFailure := 'Официальный установщик Ollama не найден во временной папке. Установите Ollama вручную с ollama.com и повторите установку Vesper.';
    Result := False;
    Exit;
  end;

  Log('Running official Ollama ' + '{#OllamaVersion}' + ' installer silently.');
  if not Exec(SetupPath, '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART /SP-', ExtractFileDir(SetupPath), SW_HIDE, ewWaitUntilTerminated, ResultCode) then
  begin
    DependencyFailure := 'Не удалось запустить установщик Ollama.';
    Result := False;
  end
  else if (ResultCode <> 0) and (ResultCode <> 3010) then
  begin
    DependencyFailure := 'Установщик Ollama завершился с кодом ' + IntToStr(ResultCode) + '. Установите Ollama вручную с ollama.com и повторите установку Vesper.';
    Result := False;
  end;
  DeleteFile(SetupPath);

  if Result then
  begin
    ExePath := '';
    for I := 1 to 60 do
    begin
      ExePath := FindOllama();
      if ExePath <> '' then
        Break;
      Sleep(500);
    end;
    if ExePath = '' then
    begin
      DependencyFailure := 'Ollama установлена, но её исполняемый файл не найден. Установите Ollama вручную и повторите установку Vesper.';
      Result := False;
    end
    else
    begin
      OllamaInstalledByUs := True;
      RegWriteDWordValue(HKCU, '{#MarkerKey}', 'OllamaInstalledByVesper', 1);
      Log('Ollama installed by Vesper setup: ' + ExePath);
    end;
  end;
end;

procedure EnsureModelReady;
var
  ExePath, ScriptPath, Parameters: String;
  ResultCode, ShowMode: Integer;
  Attempt: Integer;
  Done: Boolean;
begin
  ModelReady := False;
  ExePath := FindOllama();
  if ExePath = '' then
  begin
    DependencyFailure := 'Ollama не найдена, поэтому модель {#OllamaModel} не установлена.';
    Exit;
  end;
  ScriptPath := ExpandConstant('{app}\VesperSetupTools\Ensure-Model.ps1');
  if not FileExists(ScriptPath) then
  begin
    DependencyFailure := 'Не найден вспомогательный скрипт загрузки модели.';
    Exit;
  end;
  if WizardSilent then
    ShowMode := SW_HIDE
  else
    ShowMode := SW_SHOWNORMAL;

  Done := False;
  Attempt := 0;
  while (not Done) and (Attempt < 2) do
  begin
    Inc(Attempt);
    Parameters := '-NoLogo -NoProfile -ExecutionPolicy Bypass -File "' + ScriptPath + '" -Ollama "' + ExePath + '" -Model "{#OllamaModel}"';
    Log('Preparing local model {#OllamaModel} (attempt ' + IntToStr(Attempt) + ').');
    if Exec(PowerShellPath(), Parameters, ExtractFileDir(ExePath), ShowMode, ewWaitUntilTerminated, ResultCode) then
    begin
      Log('Ensure-Model exit code: ' + IntToStr(ResultCode));
      if ResultCode = 0 then
      begin
        Done := True;
        ModelReady := True;
      end
      else if ResultCode = 10 then
      begin
        Done := True;
        ModelReady := True;
        ModelInstalledByUs := True;
        RegWriteDWordValue(HKCU, '{#MarkerKey}', 'ModelPulledByVesper', 1);
        Log('Model {#OllamaModel} downloaded by Vesper setup.');
      end;
    end
    else
      Log('PowerShell could not be started for Ensure-Model.');

    if not Done then
    begin
      DependencyFailure := 'Не удалось подготовить локальную модель {#OllamaModel} (код ' + IntToStr(ResultCode) + '). Проверьте интернет и свободное место (нужно около 4 ГБ). Vesper установлен, но без модели чат работать не будет.';
      if WizardSilent then
        Break;
      if MsgBox(DependencyFailure + Chr(13) + Chr(10) + Chr(13) + Chr(10) + 'Повторить попытку загрузки? Нажмите «Отмена», чтобы завершить установку и докачать модель позже повторным запуском установщика.',
        mbError, MB_RETRYCANCEL) <> IDRETRY then
        Break;
      DependencyFailure := '';
    end;
  end;
end;

procedure UpdateAutoStartPath;
var
  Existing, NewValue: String;
begin
  if HasSwitch('/NOAUTOSTART') then
    Exit;
  if RegQueryStringValue(HKCU, '{#AutoRunKey}', '{#AutoRunValue}', Existing) then
  begin
    NewValue := '"' + ExpandConstant('{app}\Vesper\Vesper.exe') + '"';
    if RegWriteStringValue(HKCU, '{#AutoRunKey}', '{#AutoRunValue}', NewValue) then
      Log('Auto-start path updated to installed Vesper.')
    else
      Log('Could not update auto-start path.');
  end;
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  Ok: Boolean;
begin
  if CurStep <> ssPostInstall then
    Exit;

  UpdateAutoStartPath();

  if WizardSilent then
    Log('Checking AI dependencies.')
  else
  begin
    WizardForm.StatusLabel.Caption := 'Проверяю локальный ИИ: Ollama и модель {#OllamaModel}…';
    WizardForm.StatusLabel.Refresh;
  end;

  Ok := InstallOllamaIfNeeded();
  if Ok then
    EnsureModelReady();

  if DependencyFailure <> '' then
  begin
    Log('Dependency setup problem: ' + DependencyFailure);
    if not WizardSilent then
      MsgBox(DependencyFailure, mbError, MB_OK);
  end;
end;

function InitializeUninstall(): Boolean;
var
  Marker: DWORD;
  PromptText: String;
  HasOllamaMarker, HasModelMarker: Boolean;
begin
  Result := True;
  if UninstallSilent then
    Exit;

  if DirExists(ExpandConstant('{userappdata}\Vesper-Krul')) then
  begin
    if MsgBox('Удалить также историю чатов, настройки, заметки и сохранённые образы Vesper?' + Chr(13) + Chr(10) + Chr(13) + Chr(10) +
      'Папка: %APPDATA%\Vesper-Krul' + Chr(13) + Chr(10) +
      'Она общая для установленной и портативной копий. По умолчанию данные сохраняются.' + Chr(13) + Chr(10) + Chr(13) + Chr(10) +
      'Нажмите «Да», чтобы удалить их, или «Нет», чтобы сохранить.',
      mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
      RemoveUserDataOption := True;
  end;

  Marker := 0;
  HasOllamaMarker := RegQueryDWordValue(HKCU, '{#MarkerKey}', 'OllamaInstalledByVesper', Marker) and (Marker = 1);
  Marker := 0;
  HasModelMarker := RegQueryDWordValue(HKCU, '{#MarkerKey}', 'ModelPulledByVesper', Marker) and (Marker = 1);

  if HasOllamaMarker and HasModelMarker then
  begin
    PromptText := 'Этот установщик Vesper установил Ollama и скачал модель {#OllamaModel} (~3,3 ГБ).' + Chr(13) + Chr(10) + Chr(13) + Chr(10) +
      'Удалить также Ollama и модель? Нажмите «Да» для удаления или «Нет», чтобы оставить их для других программ.';
  end
  else if HasModelMarker then
  begin
    PromptText := 'Этот установщик Vesper скачал модель {#OllamaModel} (~3,3 ГБ).' + Chr(13) + Chr(10) + Chr(13) + Chr(10) +
      'Удалить также модель? Нажмите «Да» для удаления или «Нет», чтобы оставить её. Сама Ollama останется.';
  end
  else if HasOllamaMarker then
  begin
    PromptText := 'Этот установщик Vesper установил Ollama.' + Chr(13) + Chr(10) + Chr(13) + Chr(10) +
      'Удалить также Ollama? Нажмите «Да» для удаления или «Нет», чтобы оставить её для других программ.';
  end
  else
    PromptText := '';

  if PromptText <> '' then
  begin
    if MsgBox(PromptText, mbConfirmation, MB_YESNO or MB_DEFBUTTON2) = IDYES then
    begin
      if HasModelMarker then
        RemoveModelOption := True;
      if HasOllamaMarker then
        RemoveOllamaOption := True;
    end;
  end;
end;

procedure RemoveOwnAutoStart;
var
  Existing, InstalledExe: String;
begin
  if HasSwitch('/NOAUTOSTART') then
    Exit;
  if RegQueryStringValue(HKCU, '{#AutoRunKey}', '{#AutoRunValue}', Existing) then
  begin
    InstalledExe := ExpandConstant('{app}\Vesper\Vesper.exe');
    if Pos(LowerCase(InstalledExe), LowerCase(Existing)) > 0 then
    begin
      RegDeleteValue(HKCU, '{#AutoRunKey}', '{#AutoRunValue}');
      RegDeleteValue(HKCU, 'Software\Microsoft\Windows\CurrentVersion\Explorer\StartupApproved\Run', '{#AutoRunValue}');
      Log('Own auto-start entry removed.');
    end;
  end;
end;

procedure RemoveOptionalComponents;
var
  OllamaExe, ScriptPath, Parameters, Uninstaller: String;
  ResultCode: Integer;
begin
  if RemoveModelOption then
  begin
    OllamaExe := FindOllama();
    ScriptPath := ExpandConstant('{app}\VesperSetupTools\Ensure-Model.ps1');
    if (OllamaExe <> '') and FileExists(ScriptPath) then
    begin
      Parameters := '-NoLogo -NoProfile -ExecutionPolicy Bypass -File "' + ScriptPath + '" -Remove -Ollama "' + OllamaExe + '" -Model "{#OllamaModel}"';
      if Exec(PowerShellPath(), Parameters, ExtractFileDir(OllamaExe), SW_HIDE, ewWaitUntilTerminated, ResultCode) then
        Log('Model removal helper exit code: ' + IntToStr(ResultCode))
      else
        Log('Could not run model removal helper.');
    end;
  end;

  if RemoveOllamaOption then
  begin
    OllamaExe := FindOllama();
    if OllamaExe <> '' then
    begin
      Uninstaller := ExtractFileDir(OllamaExe) + '\unins000.exe';
      if FileExists(Uninstaller) then
      begin
        if Exec(Uninstaller, '/VERYSILENT /SUPPRESSMSGBOXES /NORESTART', ExtractFileDir(OllamaExe), SW_HIDE, ewWaitUntilTerminated, ResultCode) then
          Log('Ollama uninstaller exit code: ' + IntToStr(ResultCode))
        else
          Log('Could not run Ollama uninstaller.');
      end;
    end;
  end;
end;

procedure CurUninstallStepChanged(CurUninstallStep: TUninstallStep);
var
  DataDir: String;
begin
  if CurUninstallStep = usUninstall then
  begin
    RemoveOwnAutoStart();
    RemoveOptionalComponents();
  end
  else if CurUninstallStep = usPostUninstall then
  begin
    if RemoveUserDataOption then
    begin
      DataDir := ExpandConstant('{userappdata}\Vesper-Krul');
      if DirExists(DataDir) then
      begin
        if DelTree(DataDir, True, True, True) then
          Log('Vesper user data removed by choice.')
        else
          Log('Could not completely remove Vesper user data.');
      end;
    end;
  end;
end;
