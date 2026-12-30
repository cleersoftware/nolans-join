# Installs Nolan's Join on Windows: downloads the app and adds it to the Start menu and the desktop.
#
#   irm https://raw.githubusercontent.com/cleersoftware/nolans-join/main/install.ps1 | iex
#
# No administrator rights needed. Run it again to update.
# Your career is kept in "Nolan's Join" in your user folder.
# To remove the app:  $env:NOLANS_JOIN_UNINSTALL = 1; irm <same link> | iex

function Install-NolansJoin {
    $ErrorActionPreference = 'Stop'
    $ProgressPreference = 'SilentlyContinue'    # the progress bar makes downloads many times slower in Windows PowerShell
    [Net.ServicePointManager]::SecurityProtocol = [Net.ServicePointManager]::SecurityProtocol -bor [Net.SecurityProtocolType]::Tls12

    $repo = if ($env:NOLANS_JOIN_REPO) { $env:NOLANS_JOIN_REPO } else { 'cleersoftware/nolans-join' }
    $from = if ($env:NOLANS_JOIN_DOWNLOADS) { $env:NOLANS_JOIN_DOWNLOADS } else { "https://github.com/$repo/releases/latest/download" }
    $programs = Join-Path $env:LOCALAPPDATA 'Programs'
    $target = Join-Path $programs 'Nolans Join'
    $exe = Join-Path $target 'NolansJoin.exe'
    $links = @([Environment]::GetFolderPath('Programs'), [Environment]::GetFolderPath('Desktop')) |
        Where-Object { $_ } | ForEach-Object { Join-Path $_ "Nolan's Join.lnk" }

    if (Get-Process -Name NolansJoin -ErrorAction SilentlyContinue) {
        Write-Host "Nolan's Join is open. Close it and run this again."
        return
    }
    if ($env:NOLANS_JOIN_UNINSTALL) {
        Remove-Item Env:NOLANS_JOIN_UNINSTALL
        @($target) + $links | Where-Object { Test-Path -LiteralPath $_ } | ForEach-Object { Remove-Item -LiteralPath $_ -Recurse -Force }
        Write-Host "Nolan's Join is removed. Your career is still in the Nolan's Join folder in $HOME."
        return
    }

    $work = Join-Path ([IO.Path]::GetTempPath()) ('nolans-join-' + [guid]::NewGuid())
    New-Item -ItemType Directory -Path $work | Out-Null
    try {
        Write-Host "Downloading Nolan's Join. This can take a minute..."
        $zip = Join-Path $work 'NolansJoin.zip'
        try { Invoke-WebRequest -UseBasicParsing -Uri "$from/NolansJoin-windows.zip" -OutFile $zip }
        catch { Write-Host "Not installed: could not download $from/NolansJoin-windows.zip"; return }
        Expand-Archive -LiteralPath $zip -DestinationPath $work
        $new = Join-Path $work 'NolansJoin'
        if (-not (Test-Path -LiteralPath (Join-Path $new 'NolansJoin.exe'))) { Write-Host "Not installed: the download doesn't contain the app."; return }
        New-Item -ItemType Directory -Force -Path $programs | Out-Null
        if (Test-Path -LiteralPath $target) { Remove-Item -LiteralPath $target -Recurse -Force }
        Move-Item -LiteralPath $new -Destination $target

        $shell = New-Object -ComObject WScript.Shell
        foreach ($link in $links) {
            $shortcut = $shell.CreateShortcut($link)
            $shortcut.TargetPath = $exe
            $shortcut.WorkingDirectory = $target
            $shortcut.Description = 'A career game about SQL'
            $shortcut.Save()
        }
        Write-Host "Installed. Nolan's Join is on your desktop and in the Start menu."
        if (-not $env:NOLANS_JOIN_NO_OPEN) { Start-Process -FilePath $exe }
    }
    finally { Remove-Item -LiteralPath $work -Recurse -Force -ErrorAction SilentlyContinue }
}

Install-NolansJoin
