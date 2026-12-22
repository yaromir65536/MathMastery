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

// XP for each correct answer. Keep in step with XP_PER_CORRECT in backend/server.py.
const XP_PER_CORRECT = {
    1: 10,
    2: 20,
    3: 30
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
        const offline = new Error("Can't reach the MathsMastery server. Is it running?");
        offline.offline = true;
        throw offline;
    }

    let data = {};
    try {
        data = await response.json();
    } catch (error) {
        // The reply wasn't JSON — keep data empty.
    }

    if (!response.ok) {
        // Our Python server always explains its errors in JSON. A reply
        // with no explanation comes from something in between, e.g. Live
        // Server when the Python server isn't running.
        if (!data.error && response.status >= 500) {
            const error = new Error("Can't reach the MathsMastery server. Is it running?");
            error.offline = true;
            throw error;
        }
        const error = new Error(data.error || "Something went wrong.");
        error.status = response.status;
        throw error;
    }

    return data;
}
