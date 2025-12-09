import { useState, useEffect } from 'react';
import { useParams, Link } from 'react-router-dom';
import { formsAPI, responsesAPI, uploadAPI } from '../services/api';
import { shouldShowQuestion, validateForm } from '../utils/conditionalLogic';
import './FormViewerPage.css';

export default function FormViewerPage() {
    const { formId } = useParams();
    const [form, setForm] = useState(null);
    const [answers, setAnswers] = useState({});
    const [fileInputs, setFileInputs] = useState({}); // Store actual File objects
    const [errors, setErrors] = useState({});
    const [loading, setLoading] = useState(true);
    const [submitting, setSubmitting] = useState(false);
    const [submitted, setSubmitted] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        fetchForm();
    }, [formId]);

    const fetchForm = async () => {
        try {
            const response = await formsAPI.getById(formId);
            setForm(response.data.form);

            // Initialize answers
            const initialAnswers = {};
            response.data.form.questions.forEach(q => {
                if (q.type === 'multipleSelects') {
                    initialAnswers[q.questionKey] = [];
                } else if (q.type === 'multipleAttachments') {
                    initialAnswers[q.questionKey] = [];
                } else {
                    initialAnswers[q.questionKey] = '';
                }
            });
            setAnswers(initialAnswers);
        } catch (err) {
            setError('Form not found or unavailable');
        } finally {
            setLoading(false);
        }
    };

    const handleChange = (questionKey, value) => {
        setAnswers(prev => ({ ...prev, [questionKey]: value }));
        if (errors[questionKey]) {
            setErrors(prev => {
                const newErrors = { ...prev };
                delete newErrors[questionKey];
                return newErrors;
            });
        }
    };

    const handleMultiSelectChange = (questionKey, option, checked) => {
        setAnswers(prev => {
            const current = prev[questionKey] || [];
            if (checked) {
                return { ...prev, [questionKey]: [...current, option] };
            } else {
                return { ...prev, [questionKey]: current.filter(o => o !== option) };
            }
        });
    };

    const handleFileChange = (questionKey, files) => {
        setFileInputs(prev => ({ ...prev, [questionKey]: Array.from(files) }));
        // Store file names in answers for display
        setAnswers(prev => ({
            ...prev,
            [questionKey]: Array.from(files).map(f => f.name)
        }));
    };

    const handleSubmit = async (e) => {
        e.preventDefault();

        const validation = validateForm(form.questions, answers);
        if (!validation.isValid) {
            setErrors(validation.errors);
            return;
        }

        setSubmitting(true);
        setError(null);

        try {
            const processedAnswers = { ...answers };
            for (const question of form.questions) {
                if (question.type === 'multipleAttachments' && fileInputs[question.questionKey]?.length > 0) {
                    try {
                        const uploadResponse = await uploadAPI.uploadFiles(fileInputs[question.questionKey]);
                        processedAnswers[question.questionKey] = uploadResponse.data.files;
                    } catch (uploadErr) {
                        setError(`Failed to upload files for ${question.label}`);
                        setSubmitting(false);
                        return;
                    }
                }
            }
            await responsesAPI.submit(formId, processedAnswers);
            setSubmitted(true);
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to submit form');
        } finally {
            setSubmitting(false);
        }
    };

    const renderField = (question) => {
        const value = answers[question.questionKey];
        const hasError = errors[question.questionKey];

        switch (question.type) {
            case 'singleLineText':
                return (
                    <input
                        type="text"
                        value={value || ''}
                        onChange={(e) => handleChange(question.questionKey, e.target.value)}
                        className={hasError ? 'error' : ''}
                        placeholder={`Enter ${question.label.toLowerCase()}`}
                    />
                );

            case 'multilineText':
                return (
                    <textarea
                        value={value || ''}
                        onChange={(e) => handleChange(question.questionKey, e.target.value)}
                        className={hasError ? 'error' : ''}
                        rows={4}
                        placeholder={`Enter ${question.label.toLowerCase()}`}
                    />
                );

            case 'singleSelect':
                return (
                    <select
                        value={value || ''}
                        onChange={(e) => handleChange(question.questionKey, e.target.value)}
                        className={hasError ? 'error' : ''}
                    >
                        <option value="">Select an option...</option>
                        {question.options?.map(option => (
                            <option key={option} value={option}>{option}</option>
                        ))}
                    </select>
                );

            case 'multipleSelects':
                return (
                    <div className="checkbox-group">
                        {question.options?.map(option => (
                            <label key={option} className="checkbox-label">
                                <input
                                    type="checkbox"
                                    checked={(value || []).includes(option)}
                                    onChange={(e) => handleMultiSelectChange(question.questionKey, option, e.target.checked)}
                                />
                                {option}
                            </label>
                        ))}
                    </div>
                );

            case 'multipleAttachments':
                const files = fileInputs[question.questionKey] || [];
                return (
                    <div className="file-upload">
                        <input
                            type="file"
                            multiple
                            onChange={(e) => handleFileChange(question.questionKey, e.target.files)}
                        />
                        {files.length > 0 && (
                            <div className="file-list">
                                {files.map((file, i) => (
                                    <span key={i} className="file-tag">{file.name}</span>
                                ))}
                            </div>
                        )}
                        <p className="file-hint">Max 10MB per file. Supported: images, PDF, Word, Excel</p>
                    </div>
                );

            default:
                return <input type="text" value={value || ''} onChange={(e) => handleChange(question.questionKey, e.target.value)} />;
        }
    };

    if (loading) {
        return (
            <div className="form-viewer loading-state">
                <div className="spinner"></div>
                <p>Loading form...</p>
            </div>
        );
    }

    if (error && !form) {
        return (
            <div className="form-viewer error-state">
                <div className="error-icon">✕</div>
                <h2>Form Not Available</h2>
                <p>{error}</p>
                <Link to="/" className="btn-home">Go Home</Link>
            </div>
        );
    }

    if (submitted) {
        return (
            <div className="form-viewer success-state">
                <Link to="/dashboard" className="back-home-link">← Back to My Forms</Link>
                <p className="success-message">Your response has been submitted successfully.</p>
                <button onClick={() => {
                    setSubmitted(false);
                    setAnswers({});
                    setFileInputs({});
                    fetchForm();
                }} className="btn-another">
                    Submit Another Response
                </button>
            </div>
        );
    }

    return (
        <div className="form-viewer">
            <div className="form-container">
                <div className="form-header">
                    <h1>{form.title}</h1>
                    {form.description && <p className="form-description">{form.description}</p>}
                </div>

                {error && (
                    <div className="error-message">
                        {error}
                        <button onClick={() => setError(null)}>×</button>
                    </div>
                )}

                <form onSubmit={handleSubmit}>
                    {form.questions.map((question) => {
                        const isVisible = shouldShowQuestion(question.conditionalRules, answers);
                        if (!isVisible) return null;

                        return (
                            <div key={question.questionKey} className="form-field">
                                <label>
                                    {question.label}
                                    {question.required && <span className="required">*</span>}
                                </label>
                                {renderField(question)}
                                {errors[question.questionKey] && (
                                    <span className="field-error">{errors[question.questionKey]}</span>
                                )}
                            </div>
                        );
                    })}

                    <button type="submit" className="btn-submit" disabled={submitting}>
                        {submitting ? 'Submitting...' : 'Submit'}
                    </button>
                </form>
            </div>
        </div>
    );
}
