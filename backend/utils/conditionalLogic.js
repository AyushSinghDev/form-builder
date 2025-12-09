/**
 * @param {Object} condition 
 * @param {any} answer 
 * @returns {boolean} 
 */
function evaluateCondition(condition,answer) {
    if(answer === undefined || answer === null || answer === ''){
        return condition.operator === 'notEquals';
    }

    switch(condition.operator){
        case 'equals':
            if(Array.isArray(answer)){
                return answer.length === 1 && answer[0] === condition.value;
            }
            return answer === condition.value;
        case 'notEquals':
            if(Array.isArray(answer)){
                return !(answer.length === 1 && answer[0] === condition.value);
            }
            return answer !== condition.value;
        case 'contains':
            if(Array.isArray(answer)){
                return answer.includes(condition.value);
            }
            return String(answer).toLowerCase().includes(String(condition.value).toLowerCase());
        default:
            return true;
    }
}

/**
 * @param {Object|null} rules
 * @param {Object} answersSoFar
 * @returns {boolean}
 */
function shouldShowQuestion(rules, answersSoFar) {
    if(!rules || !rules.conditions || rules.conditions.length === 0){
        return true;
    }
    const results = rules.conditions.map(condition => {
        const answer = answersSoFar[condition.questionKey];
        return evaluateCondition(condition, answer);
    });
    if (rules.logic === 'AND') {
        return results.every(r => r === true);
    } else if (rules.logic === 'OR') {
        return results.some(r => r === true);
    }
    return results.every(r => r === true);
}

/**
 * @param {Array} questions
 * @param {Object} answersSoFar
 * @returns {Array} 
 */
function getVisibleQuestions(questions, answersSoFar) {
    return questions.filter(question =>
        shouldShowQuestion(question.conditionalRules, answersSoFar)
    );
}

/**
 * @param {Array} questions  
 * @param {Object} answers 
 * @returns {Object}
 */
function validateRequiredFields(questions, answers) {
    const errors = [];
    const visibleQuestions = getVisibleQuestions(questions, answers);

    for (const question of visibleQuestions) {
        if (question.required) {
            const answer = answers[question.questionKey];

            if (answer === undefined || answer === null || answer === '') {
                errors.push({
                    questionKey: question.questionKey,
                    message: `${question.label} is required`
                });
            } else if (Array.isArray(answer) && answer.length === 0) {
                errors.push({
                    questionKey: question.questionKey,
                    message: `${question.label} is required`
                });
            }
        }
    }

    return {
        isValid: errors.length === 0,
        errors
    };
}

/**
 * @param {Array} questions
 * @param {Object} answers
 * @returns {Object} 
 */
function validateSelectOptions(questions, answers) {
    const errors = [];
    for (const question of questions) {
        const answer = answers[question.questionKey];
        if (answer === undefined || answer === null || answer === '') {
            continue;
        }
        if (question.type === 'singleSelect') {
            if (question.options && !question.options.includes(answer)) {
                errors.push({
                    questionKey: question.questionKey,
                    message: `Invalid option for ${question.label}`
                });
            }
        }
        if (question.type === 'multipleSelects') {
            if (Array.isArray(answer)) {
                const invalidOptions = answer.filter(opt =>
                    question.options && !question.options.includes(opt)
                );
                if (invalidOptions.length > 0) {
                    errors.push({
                        questionKey: question.questionKey,
                        message: `Invalid options for ${question.label}: ${invalidOptions.join(', ')}`
                    });
                }
            }
        }
    }

    return {
        isValid: errors.length === 0,
        errors
    };
}

module.exports = {
    evaluateCondition,
    shouldShowQuestion,
    getVisibleQuestions,
    validateRequiredFields,
    validateSelectOptions
};
