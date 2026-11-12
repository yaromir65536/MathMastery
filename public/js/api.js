// =====================================================================
// MathsMastery — talking to the server
//
// Every request to our Python server goes through api(). It sends JSON,
// reads the JSON reply, and turns server errors into JavaScript errors
// with a friendly message.
// =====================================================================

const DIFFICULTIES = {
    1: "Easy",
    2: "Medium",
    3: "Hard"
};

async function api(method, path, body) {
    const options = { method: method, headers: {} };

    if (body !== undefined) {
        options.headers["Content-Type"] = "application/json";
        options.body = JSON.stringify(body);
    }

    let response;
    try {
        response = await fetch(path, options);
    } catch (error) {
        throw new Error("Can't reach the MathsMastery server. Is it running?");
    }

    let data = {};
    try {
        data = await response.json();
    } catch (error) {
        // The reply wasn't JSON — keep data empty.
    }

    if (!response.ok) {
        const error = new Error(data.error || "Something went wrong.");
        error.status = response.status;
        throw error;
    }

    return data;
}
