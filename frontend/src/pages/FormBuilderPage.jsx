import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { airtableAPI, formsAPI } from '../services/api';
import './FormBuilderPage.css';

export default function FormBuilderPage() {
    const navigate = useNavigate();
    const [step, setStep] = useState(1);
    const [bases, setBases] = useState([]);
    const [tables, setTables] = useState([]);
    const [fields, setFields] = useState([]);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    const [selectedBase, setSelectedBase] = useState(null);
    const [selectedTable, setSelectedTable] = useState(null);
    const [formTitle, setFormTitle] = useState('');
    const [formDescription, setFormDescription] = useState('');
    const [questions, setQuestions] = useState([]);

    useEffect(() => {
        fetchBases();
    }, []);

    const fetchBases = async () => {
        setLoading(true);
        try {
            const response = await airtableAPI.getBases();
            setBases(response.data.bases);
        } catch (err) {
            setError('Failed to load Airtable bases. Please make sure your Airtable integration is properly configured.');
            console.error(err);
        } finally {
            setLoading(false);
        }
    };

    const handleBaseSelect = async (baseId) => {
        const base = bases.find(b => b.id === baseId);
        setSelectedBase(base);
        setSelectedTable(null);
        setFields([]);
        setQuestions([]);

        setLoading(true);
        try {
            const response = await airtableAPI.getTables(baseId);
            setTables(response.data.tables);
            setStep(2);
        } catch (err) {
            setError('Failed to load tables');
        } finally {
            setLoading(false);
        }
    };

    const handleTableSelect = async (tableId) => {
        const table = tables.find(t => t.id === tableId);
        setSelectedTable(table);

        setLoading(true);
        try {
            const response = await airtableAPI.getFields(selectedBase.id, tableId);
            setFields(response.data.fields);
            setQuestions(response.data.fields.map((field, index) => ({
                questionKey: `q_${index}_${field.id}`,
                airtableFieldId: field.id,
                airtableFieldName: field.name,
                label: field.name,
                type: field.type,
                options: field.options || [],
                required: false,
                conditionalRules: null,
                included: true
            })));
            setFormTitle(`${table.name} Form`);
            setStep(3);
        } catch (err) {
            setError('Failed to load fields');
        } finally {
            setLoading(false);
        }
    };

    const toggleQuestionIncluded = (questionKey) => {
        setQuestions(questions.map(q =>
            q.questionKey === questionKey ? { ...q, included: !q.included } : q
        ));
    };

    const updateQuestion = (questionKey, updates) => {
        setQuestions(questions.map(q =>
            q.questionKey === questionKey ? { ...q, ...updates } : q
        ));
    };

    const addCondition = (questionKey) => {
        setQuestions(questions.map(q => {
            if (q.questionKey !== questionKey) return q;

            const existingRules = q.conditionalRules || { logic: 'AND', conditions: [] };
            return {
                ...q,
                conditionalRules: {
                    ...existingRules,
                    conditions: [...existingRules.conditions, {
                        questionKey: '',
                        operator: 'equals',
                        value: ''
                    }]
                }
            };
        }));
    };

    const updateCondition = (questionKey, conditionIndex, updates) => {
        setQuestions(questions.map(q => {
            if (q.questionKey !== questionKey) return q;

            const newConditions = [...q.conditionalRules.conditions];
            newConditions[conditionIndex] = { ...newConditions[conditionIndex], ...updates };

            return {
                ...q,
                conditionalRules: {
                    ...q.conditionalRules,
                    conditions: newConditions
                }
            };
        }));
    };

    const removeCondition = (questionKey, conditionIndex) => {
        setQuestions(questions.map(q => {
            if (q.questionKey !== questionKey) return q;

            const newConditions = q.conditionalRules.conditions.filter((_, i) => i !== conditionIndex);

            return {
                ...q,
                conditionalRules: newConditions.length > 0
                    ? { ...q.conditionalRules, conditions: newConditions }
                    : null
            };
        }));
    };

    const handleSubmit = async (publish = false) => {
        const includedQuestions = questions.filter(q => q.included).map(q => ({
            questionKey: q.questionKey,
            airtableFieldId: q.airtableFieldId,
            airtableFieldName: q.airtableFieldName,
            label: q.label,
            type: q.type,
            options: q.options,
            required: q.required,
            conditionalRules: q.conditionalRules
        }));

        if (includedQuestions.length === 0) {
            setError('Please include at least one field');
            return;
        }

        setLoading(true);
        try {
            const response = await formsAPI.create({
                title: formTitle,
                description: formDescription,
                airtableBaseId: selectedBase.id,
                airtableBaseName: selectedBase.name,
                airtableTableId: selectedTable.id,
                airtableTableName: selectedTable.name,
                questions: includedQuestions
            });

            const formId = response.data.form.id;

            if (publish) {
                await formsAPI.publish(formId);
            }

            navigate('/dashboard');
        } catch (err) {
            setError(err.response?.data?.message || 'Failed to create form');
        } finally {
            setLoading(false);
        }
    };

    const getFieldTypeLabel = (type) => {
        const labels = {
            singleLineText: 'Short Text',
            multilineText: 'Long Text',
            singleSelect: 'Single Select',
            multipleSelects: 'Multi Select',
            multipleAttachments: 'Attachment'
        };
        return labels[type] || type;
    };

    return (
        <div className="form-builder">
            <header className="builder-header">
                <Link to="/dashboard" className="back-link">← Back to Dashboard</Link>
                <h1>Create New Form</h1>
            </header>

            <main className="builder-main">
                {error && (
                    <div className="error-banner">
                        {error}
                        <button onClick={() => setError(null)}>×</button>
                    </div>
                )}

                <div className="steps-indicator">
                    <div className={`step ${step >= 1 ? 'active' : ''}`}>
                        <span className="step-number">1</span>
                        <span className="step-label">Select Base</span>
                    </div>
                    <div className="step-connector"></div>
                    <div className={`step ${step >= 2 ? 'active' : ''}`}>
                        <span className="step-number">2</span>
                        <span className="step-label">Select Table</span>
                    </div>
                    <div className="step-connector"></div>
                    <div className={`step ${step >= 3 ? 'active' : ''}`}>
                        <span className="step-number">3</span>
                        <span className="step-label">Configure Fields</span>
                    </div>
                </div>

                {step === 1 && (
                    <div className="step-content">
                        <h2>Select an Airtable Base</h2>
                        {loading ? (
                            <div className="loading">Loading bases...</div>
                        ) : (
                            <div className="selection-grid">
                                {bases.map(base => (
                                    <button
                                        key={base.id}
                                        className="selection-card"
                                        onClick={() => handleBaseSelect(base.id)}
                                    >
                                        <span className="card-icon">📁</span>
                                        <span className="card-title">{base.name}</span>
                                    </button>
                                ))}
                                {bases.length === 0 && !loading && (
                                    <div className="no-items">
                                        No bases found. Make sure you've authorized access to your Airtable bases.
                                    </div>
                                )}
                            </div>
                        )}
                    </div>
                )}

                {step === 2 && (
                    <div className="step-content">
                        <h2>Select a Table from {selectedBase?.name}</h2>
                        <button className="btn-back" onClick={() => setStep(1)}>← Change Base</button>

                        {loading ? (
                            <div className="loading">Loading tables...</div>
                        ) : (
                            <div className="selection-grid">
                                {tables.map(table => (
                                    <button
                                        key={table.id}
                                        className="selection-card"
                                        onClick={() => handleTableSelect(table.id)}
                                    >
                                        <span className="card-icon">📊</span>
                                        <span className="card-title">{table.name}</span>
                                        <span className="card-meta">{table.fieldCount} fields</span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                )}

                {step === 3 && (
                    <div className="step-content">
                        <h2>Configure Your Form</h2>
                        <button className="btn-back" onClick={() => setStep(2)}>← Change Table</button>

                        <div className="form-settings">
                            <div className="form-group">
                                <label>Form Title</label>
                                <input
                                    type="text"
                                    value={formTitle}
                                    onChange={(e) => setFormTitle(e.target.value)}
                                    placeholder="Enter form title"
                                />
                            </div>
                            <div className="form-group">
                                <label>Description (optional)</label>
                                <textarea
                                    value={formDescription}
                                    onChange={(e) => setFormDescription(e.target.value)}
                                    placeholder="Enter form description"
                                    rows={2}
                                />
                            </div>
                        </div>

                        <h3>Form Fields</h3>
                        <p className="help-text">Select which fields to include and configure their settings.</p>

                        <div className="questions-list">
                            {questions.map((question, index) => (
                                <div key={question.questionKey} className={`question-item ${!question.included ? 'excluded' : ''}`}>
                                    <div className="question-header">
                                        <label className="checkbox-wrapper">
                                            <input
                                                type="checkbox"
                                                checked={question.included}
                                                onChange={() => toggleQuestionIncluded(question.questionKey)}
                                            />
                                            <span className="question-title">{question.airtableFieldName}</span>
                                        </label>
                                        <span className="field-type-badge">{getFieldTypeLabel(question.type)}</span>
                                    </div>

                                    {question.included && (
                                        <div className="question-config">
                                            <div className="config-row">
                                                <div className="form-group">
                                                    <label>Custom Label</label>
                                                    <input
                                                        type="text"
                                                        value={question.label}
                                                        onChange={(e) => updateQuestion(question.questionKey, { label: e.target.value })}
                                                    />
                                                </div>
                                                <div className="form-group checkbox-group">
                                                    <label>
                                                        <input
                                                            type="checkbox"
                                                            checked={question.required}
                                                            onChange={(e) => updateQuestion(question.questionKey, { required: e.target.checked })}
                                                        />
                                                        Required
                                                    </label>
                                                </div>
                                            </div>

                                            {/* Conditional Logic */}
                                            <div className="conditional-section">
                                                <div className="conditional-header">
                                                    <span>Conditional Logic</span>
                                                    <button
                                                        type="button"
                                                        className="btn-add-condition"
                                                        onClick={() => addCondition(question.questionKey)}
                                                    >
                                                        + Add Condition
                                                    </button>
                                                </div>

                                                {question.conditionalRules?.conditions?.length > 0 && (
                                                    <div className="conditions-list">
                                                        <div className="logic-selector">
                                                            <label>Show this field when</label>
                                                            <select
                                                                value={question.conditionalRules.logic}
                                                                onChange={(e) => updateQuestion(question.questionKey, {
                                                                    conditionalRules: { ...question.conditionalRules, logic: e.target.value }
                                                                })}
                                                            >
                                                                <option value="AND">ALL conditions are met</option>
                                                                <option value="OR">ANY condition is met</option>
                                                            </select>
                                                        </div>

                                                        {question.conditionalRules.conditions.map((condition, condIndex) => (
                                                            <div key={condIndex} className="condition-row">
                                                                <select
                                                                    value={condition.questionKey}
                                                                    onChange={(e) => updateCondition(question.questionKey, condIndex, { questionKey: e.target.value })}
                                                                >
                                                                    <option value="">Select field...</option>
                                                                    {questions
                                                                        .filter(q => q.questionKey !== question.questionKey && q.included)
                                                                        .map(q => (
                                                                            <option key={q.questionKey} value={q.questionKey}>
                                                                                {q.label}
                                                                            </option>
                                                                        ))
                                                                    }
                                                                </select>

                                                                <select
                                                                    value={condition.operator}
                                                                    onChange={(e) => updateCondition(question.questionKey, condIndex, { operator: e.target.value })}
                                                                >
                                                                    <option value="equals">equals</option>
                                                                    <option value="notEquals">not equals</option>
                                                                    <option value="contains">contains</option>
                                                                </select>

                                                                <input
                                                                    type="text"
                                                                    value={condition.value}
                                                                    onChange={(e) => updateCondition(question.questionKey, condIndex, { value: e.target.value })}
                                                                    placeholder="Value"
                                                                />

                                                                <button
                                                                    type="button"
                                                                    className="btn-remove"
                                                                    onClick={() => removeCondition(question.questionKey, condIndex)}
                                                                >
                                                                    ×
                                                                </button>
                                                            </div>
                                                        ))}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    )}
                                </div>
                            ))}
                        </div>

                        <div className="builder-actions">
                            <button
                                className="btn-save"
                                onClick={() => handleSubmit(false)}
                                disabled={loading}
                            >
                                {loading ? 'Saving...' : 'Save as Draft'}
                            </button>
                            <button
                                className="btn-publish"
                                onClick={() => handleSubmit(true)}
                                disabled={loading}
                            >
                                {loading ? 'Publishing...' : 'Save & Publish'}
                            </button>
                        </div>
                    </div>
                )}
            </main>
        </div>
    );
}
