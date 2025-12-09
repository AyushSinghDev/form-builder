import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import './LoginPage.css';

export default function LoginPage() {
    const { user } = useAuth();
    const navigate = useNavigate();

    if (user) {
        navigate('/dashboard');
        return null;
    }

    const handleLogin = () => {
        window.location.href = `${import.meta.env.VITE_API_URL}/auth/airtable`;
    };

    return (
        <div className="landing">
            <nav className="nav">
                <div className="nav-brand">FormFlow</div>
                <button className="nav-login" onClick={handleLogin}>
                    Sign in
                </button>
            </nav>

            <main className="hero">
                <div className="hero-content">
                    <h1>Forms that work<br />with your data</h1>
                    <p>
                        Connect to Airtable. Build forms in minutes.
                        Collect responses automatically.
                    </p>
                    <button className="cta-button" onClick={handleLogin}>
                        Get Started
                    </button>
                </div>
            </main>

            <section className="features">
                <div className="features-row">
                    <div className="feature-card">
                        <h3>Quick Connect</h3>
                    </div>
                    <div className="feature-card">
                        <h3>Smart Logic</h3>
                    </div>
                    <div className="feature-card">
                        <h3>Auto Validate</h3>
                    </div>
                </div>
                <div className="features-row">
                    <div className="feature-card">
                        <h3>Dual Sync</h3>
                    </div>
                    <div className="feature-card">
                        <h3>Live Updates</h3>
                    </div>
                </div>
            </section>

            <footer className="footer">
                <span>FormFlow</span>
            </footer>
        </div>
    );
}
