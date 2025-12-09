import axios from 'axios';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// Create axios instance
const api = axios.create({
    baseURL: API_URL,
    headers: {
        'Content-Type': 'application/json'
    }
});

// Add auth token to requests
api.interceptors.request.use((config) => {
    const token = localStorage.getItem('token');
    if (token) {
        config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
});

// Handle auth errors
api.interceptors.response.use(
    (response) => response,
    (error) => {
        if (error.response?.status === 401) {
            localStorage.removeItem('token');
            window.location.href = '/login';
        }
        return Promise.reject(error);
    }
);

// Auth API
export const authAPI = {
    getLoginUrl: () => `${API_URL}/auth/airtable`,
    getMe: () => api.get('/auth/me'),
    logout: () => {
        localStorage.removeItem('token');
        return api.post('/auth/logout');
    }
};

export const airtableAPI = {
    getBases: () => api.get('/airtable/bases'),
    getTables: (baseId) => api.get(`/airtable/bases/${baseId}/tables`),
    getFields: (baseId, tableId) => api.get(`/airtable/bases/${baseId}/tables/${tableId}/fields`)
};
export const formsAPI = {
    create: (formData) => api.post('/forms', formData),
    getAll: () => api.get('/forms'),
    getById: (formId) => api.get(`/forms/${formId}`),
    update: (formId, formData) => api.put(`/forms/${formId}`, formData),
    delete: (formId) => api.delete(`/forms/${formId}`),
    publish: (formId, options = {}) => api.post(`/forms/${formId}/publish`, options)
};
export const responsesAPI = {
    submit: (formId, answers) => api.post(`/forms/${formId}/responses`, { answers }),
    getAll: (formId) => api.get(`/forms/${formId}/responses`),
    getById: (formId, responseId) => api.get(`/forms/${formId}/responses/${responseId}`)
};
export const uploadAPI = {
    uploadFiles: (files) => {
        const formData = new FormData();
        files.forEach(file => formData.append('files', file));
        return api.post('/upload', formData, {
            headers: { 'Content-Type': 'multipart/form-data' }
        });
    }
};

export default api;

