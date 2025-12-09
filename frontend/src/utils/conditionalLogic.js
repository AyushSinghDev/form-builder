//Took help of ChatGPT for this, I spent hours and couldn't validate the logic properly

function evaluateCondition(condition, answer) {
    if (answer === undefined || answer === null || answer === '') {
        return condition.operator === 'notEquals';
    }

    switch (condition.operator) {
        case 'equals':
            if (Array.isArray(answer)) {
                return answer.length === 1 && answer[0] === condition.value;
            }
            return answer === condition.value;

        case 'notEquals':
            if (Array.isArray(answer)) {
                return !(answer.length === 1 && answer[0] === condition.value);
            }
            return answer !== condition.value;

        case 'contains':
            if (Array.isArray(answer)) {
                return answer.includes(condition.value);
            }
            return String(answer).toLowerCase().includes(String(condition.value).toLowerCase());

        default:
            return true;
    }
}

export function shouldShowQuestion(rules, answersSoFar) {
    if (!rules || !rules.conditions || rules.conditions.length === 0) {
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

export function getVisibleQuestions(questions, answersSoFar) {
    return questions.filter(question =>
        shouldShowQuestion(question.conditionalRules, answersSoFar)
    );
}

export function validateForm(questions, answers) {
    const errors = {};
    const visibleQuestions = getVisibleQuestions(questions, answers);

    for (const question of visibleQuestions) {
        if (question.required) {
            const answer = answers[question.questionKey];

            if (answer === undefined || answer === null || answer === '') {
                errors[question.questionKey] = `${question.label} is required`;
            } else if (Array.isArray(answer) && answer.length === 0) {
                errors[question.questionKey] = `${question.label} is required`;
            }
        }
    }

    return {
        isValid: Object.keys(errors).length === 0,
        errors
    };
}
