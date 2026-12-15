## Backend (`sevadharm-backend`)

First-time setup (PowerShell):
```powershell
cd sevadharm-backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
copy .env.example .env   # then fill in your Supabase / API keys
```

Run the backend server:
```powershell
cd sevadharm-backend
.\venv\Scripts\uvicorn.exe main:app --reload --port 8000
```

Run backend tests:
```powershell
cd sevadharm-backend
.\venv\Scripts\python.exe -m pytest
```

## Frontend (`sevadharm-frontend`)

First-time setup:
```powershell
cd sevadharm-frontend
npm install
copy .env.example .env   # then fill in your Supabase / Gemini / Maps keys
```

Run the frontend dev server:
```powershell
cd sevadharm-frontend
npm run dev
```
