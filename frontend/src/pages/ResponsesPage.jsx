import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { formsAPI, responsesAPI } from '../services/api';
import './ResponsesPage.css';

export default function ResponsesPage() {
    const { formId } = useParams();
    const [form, setForm] = useState(null);
    const [responses, setResponses] = useState([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState(null);
    const [selectedResponse, setSelectedResponse] = useState(null);

    useEffect(() => {
        fetchData();
    }, [formId]);

    const fetchData = async () => {
        try {
            const [formRes, responsesRes] = await Promise.all([
                formsAPI.getById(formId),
                responsesAPI.getAll(formId)
            ]);
            setForm(formRes.data.form);
            setResponses(responsesRes.data.responses);
        } catch (err) {
            setError('Failed to load responses');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const formatDate = (date) => {
        return new Date(date).toLocaleString();
    };

    const getStatusBadgeClass = (status) => {
        return status === 'active' ? 'status-active' : 'status-deleted';
    };

    if (loading) {
        return (
            <div className="responses-page">
                <div className="loading">Loading responses...</div>
            </div>
        );
    }

    return (
        <div className="responses-page">
            <header className="responses-header">
                <Link to="/dashboard" className="back-link">← Back to Dashboard</Link>
                <div className="header-content">
                    <h1>{form?.title || 'Form'} - Responses</h1>
                    <span className="response-count">{responses.length} responses</span>
                </div>
            </header>

            <main className="responses-main">
                {error && <div className="error-message">{error}</div>}

                {responses.length === 0 ? (
                    <div className="empty-state">
                        <div className="empty-icon">📭</div>
                        <h3>No responses yet</h3>
                        <p>Share your form link to start collecting responses</p>
                    </div>
                ) : (
                    <div className="responses-layout">
                        <div className="responses-list">
                            <table>
                                <thead>
                                    <tr>
                                        <th>ID</th>
                                        <th>Submitted</th>
                                        <th>Status</th>
                                        <th>Preview</th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {responses.map((response) => (
                                        <tr
                                            key={response.id}
                                            onClick={() => setSelectedResponse(response)}
                                            className={selectedResponse?.id === response.id ? 'selected' : ''}
                                        >
                                            <td className="id-cell">
                                                <code>{response.id.slice(-8)}</code>
                                            </td>
                                            <td>{formatDate(response.createdAt)}</td>
                                            <td>
                                                <span className={`status-badge ${getStatusBadgeClass(response.status)}`}>
                                                    {response.status === 'active' ? 'Active' : 'Deleted in Airtable'}
                                                </span>
                                            </td>
                                            <td className="preview-cell">
                                                {response.answersPreview?.slice(0, 2).map((item, i) => (
                                                    <span key={i} className="preview-item">
                                                        <strong>{item.label}:</strong> {item.value}
                                                    </span>
                                                ))}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>

                        {selectedResponse && (
                            <div className="response-detail">
                                <div className="detail-header">
                                    <h3>Response Details</h3>
                                    <button onClick={() => setSelectedResponse(null)} className="btn-close">×</button>
                                </div>

                                <div className="detail-meta">
                                    <div className="meta-item">
                                        <span className="meta-label">Response ID</span>
                                        <span className="meta-value"><code>{selectedResponse.id}</code></span>
                                    </div>
                                    <div className="meta-item">
                                        <span className="meta-label">Airtable Record</span>
                                        <span className="meta-value"><code>{selectedResponse.airtableRecordId}</code></span>
                                    </div>
                                    <div className="meta-item">
                                        <span className="meta-label">Submitted</span>
                                        <span className="meta-value">{formatDate(selectedResponse.createdAt)}</span>
                                    </div>
                                    <div className="meta-item">
                                        <span className="meta-label">Status</span>
                                        <span className={`status-badge ${getStatusBadgeClass(selectedResponse.status)}`}>
                                            {selectedResponse.status}
                                        </span>
                                    </div>
                                </div>

                                <div className="detail-answers">
                                    <h4>Answers</h4>
                                    {form?.questions.map(question => {
                                        const answer = selectedResponse.answers[question.questionKey];
                                        if (answer === undefined || answer === null || answer === '') return null;

                                        const renderAnswerValue = () => {
                                            // Attachment array: show as list of filenames with links when possible
                                            if (question.type === 'multipleAttachments' && Array.isArray(answer)) {
                                                return (
                                                    <span className="answer-attachments">
                                                        {answer.map((att, idx) => {
                                                            const name = att.filename || att.url || 'Attachment';
                                                            return att.url ? (
                                                                <a key={idx} href={att.url} target="_blank" rel="noreferrer">
                                                                    {name}
                                                                </a>
                                                            ) : (
                                                                <span key={idx}>{name}</span>
                                                            );
                                                        }).reduce((prev, curr) => prev === null ? [curr] : [...prev, ', ', curr], null)}
                                                    </span>
                                                );
                                            }

                                            // Generic arrays
                                            if (Array.isArray(answer)) {
                                                return answer.join(', ');
                                            }

                                            // Fallback scalar
                                            return String(answer);
                                        };

                                        return (
                                            <div key={question.questionKey} className="answer-item">
                                                <span className="answer-label">{question.label}</span>
                                                <span className="answer-value">
                                                    {renderAnswerValue()}
                                                </span>
                                            </div>
                                        );
                                    })}
                                </div>
                            </div>
                        )}
                    </div>
                )}
            </main>
        </div>
    );
}
