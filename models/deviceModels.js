export function deviceResponse(statusCode, result = null, actionResponse = null) {
    return {
        statusCode,
        isSuccess: statusCode === 200,
        errorMessages: [],
        result,
        actionResponse,
        isValid: true,
    };
}
