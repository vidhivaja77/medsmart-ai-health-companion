# 🩺 MedSmart – AI-Powered Health Companion

### Your Health, Smarter and Simpler. 💜

MedSmart is a full-stack AI-powered health companion built using the MERN stack. It helps users manage their health information through intelligent AI assistance, prescription scanning, medical history management, and personalized health tools.

![React](https://img.shields.io/badge/React-2026-blue?logo=react)
![Node.js](https://img.shields.io/badge/Node.js-Backend-green?logo=node.js)
![Express.js](https://img.shields.io/badge/Express.js-Framework-black?logo=express)
![MongoDB](https://img.shields.io/badge/MongoDB-Database-green?logo=mongodb)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-Styling-06B6D4?logo=tailwindcss)
![Gemini AI](https://img.shields.io/badge/Gemini-AI-8E75B2?logo=googlegemini)

---

## ✨ Overview

MedSmart provides a centralized platform for managing personal health-related information with the help of modern web technologies and AI integration.

The application combines secure authentication, an interactive dashboard, prescription OCR, medical record management, medicine management, and an AI-powered health assistant into one user-friendly platform.

## 🚀 Key Features

### 🔐 1. Secure Authentication
- User registration and login.
- JWT-based authentication.
- Password hashing using bcrypt.
- Protected routes and profile management.

### 🤖 2. AI Health Assistant
- Integrated Google Gemini Developer API.
- AI-powered conversational health assistance.
- Authenticated chat requests through backend REST APIs.
- Chat history stored in MongoDB for authenticated users.
- Backend securely manages Gemini API credentials.

### 📄 3. Prescription OCR
- Upload medical prescription images.
- Extract text from prescriptions using Tesseract OCR.
- Process extracted prescription information.
- Simplify access to prescription details.

### 📊 4. Interactive Dashboard
- Centralized health dashboard.
- Organized health-related information.
- Interactive and user-friendly interface.

### 💊 5. Medicine Management
- Manage medicine-related information.
- Store and access medicine records.
- Medicine and reminder management.

### 🏥 6. Medical History Management
- Maintain personal medical records.
- Store and access medical history.
- Organized health information management.
  
### 📥 7. PDF Report Export
- Generate and download medical history reports in PDF format.
- Export organized health-related information as downloadable reports.
- Easy access to saved medical records.

### ⚙️ 8. Profile & Settings
- User profile management.
- Personalized preferences.
- Account settings.

---

## 🛠️ Tech Stack

| Category | Technologies |
|---|---|
| Frontend | React.js, Vite |
| Styling | Tailwind CSS, CSS3 |
| Backend | Node.js, Express.js |
| Database | MongoDB, Mongoose |
| Authentication | JWT, bcrypt |
| AI Integration | Google Gemini Developer API |
| OCR | Tesseract OCR |
| Charts | Recharts |
| Routing | React Router |
| Tools | Git, GitHub, Postman |

---

## 🏗️ Project Architecture

```text
MedSmart/
│
├── backend/
│   ├── config/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── server.js
│   └── package.json
│
├── docs/
├── public/
├── shared/
│
├── src/
│   ├── assets/
│   ├── components/
│   ├── pages/
│   ├── services/
│   ├── utils/
│   ├── App.jsx
│   └── main.jsx
│
├── .env.example
├── .gitignore
├── package.json
└── README.md
```

---

## ⚙️ Installation & Setup

Follow these steps to run MedSmart locally.

### 1. Clone the Repository

```bash
git clone https://github.com/vidhivaja77/medsmart-ai-health-companion.git

cd medsmart-ai-health-companion
```

### 2. Install Frontend Dependencies

```bash
npm install
```

### 3. Install Backend Dependencies

```bash
cd backend
npm install
cd ..
```

### 4. Configure Environment Variables

Create the frontend environment file:

```bash
cp .env.example .env
```

Create the backend environment file:

```bash
cd backend
cp .env.example .env
```

Configure the required environment variables using the example files.

These include:
- MongoDB connection string.
- JWT authentication secret.
- Gemini API key.
- Other backend configuration values specified in the example file.

### 5. Configure Gemini API

1. Visit [Google AI Studio](https://aistudio.google.com/).
2. Generate your Gemini API key.
3. Add the key to `backend/.env` as `GEMINI_API_KEY`.
4. Configure `GEMINI_MODEL` if required.

**Security Note:** Keep API keys and database credentials in backend environment variables. Never commit actual `.env` files to GitHub.

### 6. Start the Backend

Open a terminal:

```bash
cd backend
npm run dev
```

### 7. Start the Frontend

Open another terminal in the project root:

```bash
npm run dev
```

Open the local URL displayed by Vite in your browser.

---

## 🔒 Security & Data Handling

- Passwords are securely hashed using bcrypt.
- JWT authentication protects private application routes.
- Gemini API credentials remain on the backend.
- Chat history is stored in MongoDB under the authenticated user.
- Only chat messages are sent to Gemini; saved medicines and medical history are not included in those requests.
- Environment files containing sensitive credentials are excluded from version control.

---

## 🧪 Testing

The project includes automated tests covering selected backend routes, services, authentication utilities, and frontend utility functions.

Test files are included in the repository.

---

## 📌 Project Status

MedSmart includes working authentication, dashboard functionality, medical information management, prescription OCR, and AI assistant integration.

**Current Development:** Automated notification delivery is the remaining feature under development.

---

## 🎯 Future Enhancements

- Automated medicine notification delivery.
- Enhanced AI-powered health insights.
- Additional health analytics and reporting.
- Further improvements to prescription information extraction.
- Cloud deployment and production optimization.

---

## 👩‍💻 Developer

**Vidhi Vaja**

B.Tech – Information Technology  
Uka Tarsadia University

Passionate about Full Stack Development, AI Integration, and building practical web applications.

🔗 **GitHub Profile:** [github.com/vidhivaja77](https://github.com/vidhivaja77)

🔗 **Project Repository:** [MedSmart – AI-Powered Health Companion](https://github.com/vidhivaja77/medsmart-ai-health-companion)

---

⭐ If you find MedSmart interesting, consider giving this repository a star!

**Built with passion, creativity, and code. 💜**
