# Starts the three Vigilant AI services, each in its own PowerShell window.
$root = "D:\vigilant-ai"

# Free the ports first, in case an old process is still holding them
foreach ($port in 3000, 5173, 8000) {
  Get-NetTCPConnection -LocalPort $port -State Listen -ErrorAction SilentlyContinue |
    ForEach-Object { Stop-Process -Id $_.OwningProcess -Force -ErrorAction SilentlyContinue }
}

Start-Process powershell -ArgumentList '-NoExit','-Command',"cd '$root\ai-service'; .\.venv\Scripts\Activate.ps1; python -m app.main"
Start-Process powershell -ArgumentList '-NoExit','-Command',"cd '$root\backend'; npm run start:dev"
Start-Process powershell -ArgumentList '-NoExit','-Command',"cd '$root\frontend'; npm run dev"