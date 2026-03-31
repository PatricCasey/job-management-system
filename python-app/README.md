# ResumeAI Python Desktop Application

A Python desktop application that replicates the React frontend functionality.

## Features

- **Login/Register** - User authentication with the backend API
- **Dashboard** - Generate AI-powered resumes from job descriptions
- **Analytics** - View resume generation statistics with charts
- **Search** - Search through previously generated resumes

## Prerequisites

- Python 3.9 or higher
- pip (Python package manager)

## Quick Start (Development)

1. Install dependencies:
```bash
cd python-app
pip install -r requirements.txt
```

2. Update the API URL in `config.py`:
```python
API_BASE_URL = "http://your-vps-ip:5000/api"
```

3. Run the application:
```bash
python main.py
```

## Build Executable

To create a standalone executable:

```bash
python build.py
```

The executable will be created in the `dist/` folder:
- Windows: `dist/ResumeAI.exe`
- Linux: `dist/ResumeAI`
- macOS: `dist/ResumeAI`

## Backend Deployment (VPS)

### 1. Prepare Your VPS

Connect to your VPS and install required software:

```bash
# Update system
sudo apt update && sudo apt upgrade -y

# Install Node.js 20.x
curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
sudo apt install -y nodejs

# Install MongoDB
curl -fsSL https://www.mongodb.org/static/pgp/server-7.0.asc | sudo gpg -o /usr/share/keyrings/mongodb-server-7.0.gpg --dearmor
echo "deb [ signed-by=/usr/share/keyrings/mongodb-server-7.0.gpg ] https://repo.mongodb.org/apt/ubuntu jammy/mongodb-org/7.0 multiverse" | sudo tee /etc/apt/sources.list.d/mongodb-org-7.0.list
sudo apt update
sudo apt install -y mongodb-org
sudo systemctl start mongod
sudo systemctl enable mongod

# Install LibreOffice (for PDF conversion)
sudo apt install -y libreoffice

# Install PM2 for process management
sudo npm install -g pm2
```

### 2. Upload Backend Code

Upload the `backend/` folder to your VPS:

```bash
# From your local machine
scp -r /path/to/Resume/backend user@your-vps-ip:/home/user/resume-backend
```

### 3. Configure Backend

SSH into your VPS and configure:

```bash
cd /home/user/resume-backend

# Install dependencies
npm install

# Create/edit .env file
nano .env
```

Add these environment variables to `.env`:
```
PORT=5000
MONGODB_URI=mongodb://localhost:27017/resumedb
CHATGPT_API_KEY=your-openai-api-key
JWT_SECRET=your-jwt-secret-key
```

### 4. Start Backend

```bash
# Start with PM2
pm2 start index.js --name resume-api

# Save PM2 config for auto-restart on reboot
pm2 save
pm2 startup
```

### 5. Configure Firewall

```bash
# Allow port 5000
sudo ufw allow 5000

# Or use nginx as reverse proxy (recommended for production)
sudo apt install nginx
```

Example nginx config (`/etc/nginx/sites-available/resume-api`):
```nginx
server {
    listen 80;
    server_name your-domain.com;

    location /api {
        proxy_pass http://localhost:5000/api;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
        proxy_read_timeout 300s;
        proxy_connect_timeout 300s;
    }
}
```

Enable the site:
```bash
sudo ln -s /etc/nginx/sites-available/resume-api /etc/nginx/sites-enabled/
sudo nginx -t
sudo systemctl restart nginx
```

### 6. Update Python App Config

Update `config.py` in the Python app to point to your VPS:

```python
API_BASE_URL = "http://your-vps-ip:5000/api"
# Or if using nginx with domain:
API_BASE_URL = "http://your-domain.com/api"
```

## Troubleshooting

### Connection Refused
- Check if the backend is running: `pm2 status`
- Check firewall: `sudo ufw status`
- Check if port is listening: `netstat -tlnp | grep 5000`

### MongoDB Connection Error
- Check MongoDB status: `sudo systemctl status mongod`
- Start MongoDB: `sudo systemctl start mongod`

### PDF Generation Issues
- Ensure LibreOffice is installed: `libreoffice --version`
- Check fonts folder exists in backend

### Build Errors
- Ensure all dependencies are installed: `pip install -r requirements.txt`
- Try upgrading PyInstaller: `pip install --upgrade pyinstaller`

## Project Structure

```
python-app/
├── main.py           # Main application
├── api_client.py     # API communication
├── config.py         # Configuration (API URL)
├── styles.py         # UI styling
├── requirements.txt  # Python dependencies
├── build.py          # Build script
└── README.md         # This file
```
