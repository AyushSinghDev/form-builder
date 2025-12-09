import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { formsAPI } from '../services/api';
import './DashboardPage.css';

export default function DashboardPage() {
    const { user, logout } = useAuth();
    const navigate = useNavigate();
    const [forms, setForms] = useState([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        fetchForms();
    }, []);

    const fetchForms = async () => {
        try {
            const response = await formsAPI.getAll();
            setForms(response.data.forms);
        } catch (error) {
            console.error('Failed to fetch forms:', error);
        } finally {
            setLoading(false);
        }
    };

    const handleDelete = async (formId) => {
        if (!confirm('Are you sure you want to delete this form?')) return;

        try {
            await formsAPI.delete(formId);
            setForms(forms.filter(f => f.id !== formId));
        } catch (error) {
            console.error('Failed to delete form:', error);
        }
    };

    const handleLogout = () => {
        logout();
        navigate('/login');
    };

    return (
        <div className="dashboard">
            <header className="dashboard-header">
                <div className="header-content">
                    <div className="brand">
                        <span className="brand-title">Form Builder</span>
                    </div>
                    <div className="header-right">
                        <span className="user-email">{user?.email}</span>
                        <button className="btn-logout" onClick={handleLogout}>
                            Logout
                        </button>
                    </div>
                </div>
            </header>

            <main className="dashboard-main">
                <div className="section-header">
                    <h2>My Forms</h2>
                    <Link to="/builder" className="btn-create">
                        + Create New Form
                    </Link>
                </div>

                {loading ? (
                    <div className="loading">Loading your forms...</div>
                ) : forms.length === 0 ? (
                    <div className="empty-state">
                        <div className="empty-icon">📋</div>
                        <h3>No forms yet</h3>
                        <p>Create your first form to get started</p>
                    </div>
                ) : (
                    <div className="forms-grid">
                        {forms.map(form => (
                            <div key={form.id} className="form-card">
                                <div className="form-card-header">
                                    <h3>{form.title}</h3>
                                    <p>{form.description || 'No description'}</p>
                                </div>
                                <div className="form-card-body">
                                    <div className="form-meta">
                                        <span>{form.questions?.length || 0} questions</span>
                                        <span className={`status-badge ${form.isPublished ? 'published' : 'draft'}`}>
                                            {form.isPublished ? 'Published' : 'Draft'}
                                        </span>
                                    </div>
                                    <div className="form-card-actions">
                                        {form.isPublished && (
                                            <Link to={`/form/${form.id}`} className="btn-view">
                                                View Form
                                            </Link>
                                        )}
                                        <Link to={`/forms/${form.id}/responses`} className="btn-responses">
                                            Responses
                                        </Link>
                                        <button
                                            className="btn-delete"
                                            onClick={() => handleDelete(form.id)}
                                        >
                                            🗑️
                                        </button>
                                    </div>
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </main>
        </div>
    );
}
