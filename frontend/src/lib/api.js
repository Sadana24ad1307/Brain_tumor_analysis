import axios from "axios";

// Local FastAPI backend
const BACKEND_URL = "http://localhost:8000";

export const API = `${BACKEND_URL}/api`;

export const api = axios.create({
  baseURL: API,
  timeout: 60000,
});