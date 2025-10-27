// This function is our new "secure switchboard".
// It maps a funnel name (from the dropdown) to a Vercel Environment Variable.
const getApiKeyForFunnel = (funnelName) => {
    switch (funnelName) {
        case 'astro':
            return process.env.BUNNY_KEY_ASTRO;
        case 'AstroLMS':
            return process.env.BUNNY_KEY_ASTROLMS;
        case 'C2C LMS':
            return process.env.BUNNY_KEY_C2C_LMS;
        case 'Dr Finance (Presto Public)':
            return process.env.BUNNY_KEY_DR_FINANCE_PRESTO;
        case 'InfiniteLMS':
            return process.env.BUNNY_KEY_INFINITELMS; // We will have you rename your old key to this
        case 'Internal Use':
            return process.env.BUNNY_KEY_INTERNAL_USE;
        case 'MadAboutSportsLMS':
            return process.env.BUNNY_KEY_MADABOUTSPORTSLMS;
        case 'ProfitUniLMS':
            return process.env.BUNNY_KEY_PROFITUNILMS;
        case 'SPRINGPAD (Presto Public)':
            return process.env.BUNNY_KEY_SPRINGPAD_PRESTO;
        case 'TechGurukul LMS (Presto Public)':
            return process.env.BUNNY_KEY_TECHGURUKUL_PRESTO;
        case 'WDNTV':
            return process.env.BUNNY_KEY_WDNTV;
        case 'Yogalution LMS':
            return process.env.BUNNY_KEY_YOGALUTION_LMS;
        
        // If no funnel matches, we return null.
        default:
            return null;
    }
}

// This helper function parses the "Simple Format"
const parseChapters = (text) => {
    // ... (rest of the function is unchanged)
    const lines = text.split('\n').filter(line => line.trim() !== '');
    const chapters = lines.map(line => {
        const parts = line.split(',');
        if (parts.length < 3) {
            throw new Error(`Invalid simple format line: "${line}"`);
        }
        const start = parseInt(parts[0].trim(), 10);
        const end = parseInt(parts[1].trim(), 10);
        const title = parts.slice(2).join(',').trim(); // Join remaining parts for title

        if (isNaN(start) || isNaN(end)) {
            throw new Error(`Invalid start/end time in line: "${line}"`);
        }
        return { title, start, end };
    });
    return { chapters };
};

// This is our main API handler
export default async function handler(req, res) {
    if (req.method !== 'POST') {
        return res.status(405).json({ error: 'Method Not Allowed' });
    }

    try {
        const { funnel, libraryId, videoId, chaptersText } = req.body;

        // --- NEW SECURITY CHECK ---
        // 1. Check if a funnel was selected
        if (!funnel) {
            return res.status(400).json({ error: 'No funnel selected.' });
        }

        // 2. Get the secure API key from our "switchboard"
        const apiKey = getApiKeyForFunnel(funnel);

        // 3. Check if the key exists on our server
        if (!apiKey) {
            return res.status(500).json({ error: `API Key for funnel "${funnel}" is not configured on the server.` });
        }
        // --- END OF NEW CHECKS ---


        if (!libraryId || !videoId || !chaptersText) {
            return res.status(400).json({ error: 'Missing required fields: libraryId, videoId, and chaptersText.' });
        }

        let bodyPayload;

        // Try to parse as JSON first
        try {
            bodyPayload = JSON.parse(chaptersText);
            if (!bodyPayload.chapters) {
                throw new Error('JSON is missing "chapters" key.');
            }
        } catch (jsonError) {
            // If JSON parsing fails, try to parse as "Simple Format"
            try {
                bodyPayload = parseChapters(chaptersText);
            } catch (simpleFormatError) {
                return res.status(400).json({ error: `Invalid format. Text is not valid JSON or Simple Format. ${simpleFormatError.message}` });
            }
        }

        const bunnyApiUrl = `https://video.bunnycdn.com/library/${libraryId}/videos/${videoId}`;

        const response = await fetch(bunnyApiUrl, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'AccessKey': apiKey // Use the key we securely selected
            },
            body: JSON.stringify(bodyPayload)
        });

        if (!response.ok) {
            const errorText = await response.text();
            return res.status(response.status).json({ error: `Bunny.net API Error: ${errorText}` });
        }

        const result = await response.json();
        return res.status(200).json(result);

    } catch (error) {
        return res.status(500).json({ error: `Server error: ${error.message}` });
    }
}

