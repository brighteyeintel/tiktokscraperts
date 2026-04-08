export interface TikTokUserInfo {
    userId: string;
    uniqueId: string;
    nickname: string;
    followers: number;
    following: number;
    likes: number;
    videos: number;
    signature: string;
    verified: boolean;
    secUid: string;
    commentSetting: number;
    privateAccount: boolean;
    region: string;
    heart: number;
    diggCount: number;
    friendCount: number;
    profileUrl: string;
    socialLinks: string[];
}

/**
 * Fetches and extracts public TikTok user information.
 * 
 * @param identifier The username or user ID to scrape.
 * @param byId Whether the identifier is a user ID (true) or a username (false).
 * @returns A promise that resolves to TikTokUserInfo, or null if the profile could not be fetched.
 */
export async function getTikTokUserInfo(identifier: string, byId = false): Promise<TikTokUserInfo | null> {
    let cleanIdentifier = identifier;
    if (!byId && cleanIdentifier.startsWith('@')) {
        cleanIdentifier = cleanIdentifier.substring(1);
    }
    
    const url = `https://www.tiktok.com/@${cleanIdentifier}`;
    
    try {
        const response = await fetch(url, {
            headers: {
                'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/91.0.4472.124 Safari/537.36'
            }
        });

        if (!response.ok) {
            console.error(`Error: Unable to fetch profile. Status code: ${response.status}`);
            return null;
        }

        const htmlContent = await response.text();

        const getStringMatch = (regex: RegExp): string => {
            const match = htmlContent.match(regex);
            return match && match[1] ? match[1] : `No match found`;
        };

        const getNumberMatch = (regex: RegExp): number => {
            const match = htmlContent.match(regex);
            return match && match[1] ? parseInt(match[1], 10) : 0;
        };
        
        const getBooleanMatch = (regex: RegExp): boolean => {
            const match = htmlContent.match(regex);
            return match && match[1] ? match[1] === 'true' : false;
        };

        const profilePicRaw = getStringMatch(/"avatarLarger":"(.*?)"/);
        const profileUrl = profilePicRaw !== 'No match found' ? profilePicRaw.replace(/\\u002F/g, '/') : 'No match found';
        
        let signature = getStringMatch(/"signature":"(.*?)"/);
        // Provide a default empty string for the bio if not found for regex scanning
        if (signature === 'No match found') {
            signature = "";
        }

        const info: TikTokUserInfo = {
            userId: getStringMatch(/"webapp\.user-detail":{"userInfo":{"user":{"id":"(\d+)"/),
            uniqueId: getStringMatch(/"uniqueId":"(.*?)"/),
            nickname: getStringMatch(/"nickname":"(.*?)"/),
            followers: getNumberMatch(/"followerCount":(\d+)/),
            following: getNumberMatch(/"followingCount":(\d+)/),
            likes: getNumberMatch(/"heartCount":(\d+)/),
            videos: getNumberMatch(/"videoCount":(\d+)/),
            signature: signature,
            verified: getBooleanMatch(/"verified":(true|false)/),
            secUid: getStringMatch(/"secUid":"(.*?)"/),
            commentSetting: getNumberMatch(/"commentSetting":(\d+)/),
            privateAccount: getBooleanMatch(/"privateAccount":(true|false)/),
            region: getStringMatch(/"ttSeller":false,"region":"([^"]*)"/),
            heart: getNumberMatch(/"heart":(\d+)/),
            diggCount: getNumberMatch(/"diggCount":(\d+)/),
            friendCount: getNumberMatch(/"friendCount":(\d+)/),
            profileUrl: profileUrl,
            socialLinks: []
        };

        const socialLinks = new Set<string>();

        // METHOD 1: Extract links with target parameter
        const targetRegex = /href="(https:\/\/www\.tiktok\.com\/link\/v2\?[^"]*?scene=bio_url[^"]*?target=([^"&]+))"/g;
        let match;
        while ((match = targetRegex.exec(htmlContent)) !== null) {
            const fullUrl = match[1];
            const targetEncoded = match[2];
            const targetDecoded = decodeURIComponent(targetEncoded);
            
            const textPattern = new RegExp(`href="${fullUrl.replace(/[.*+?^$\\{}()|[\\]\\\\]/g, '\\\\$&')}"[^>]*>.*?<span[^>]*SpanLink[^>]*>([^<]+)</span>`, 's');
            const textMatch = htmlContent.match(textPattern);
            const linkText = textMatch ? textMatch[1] : targetDecoded;
            socialLinks.add(`Link: ${linkText} - ${targetDecoded}`);
        }

        // METHOD 2: Find all SpanLink classes that look like URLs
        const spanRegex = /<span[^>]*class="[^"]*SpanLink[^"]*">([^<]+)<\/span>/g;
        while ((match = spanRegex.exec(htmlContent)) !== null) {
            const spanText = match[1];
            if (spanText.includes('.') && !spanText.includes(' ')) {
                socialLinks.add(`Link: ${spanText} - ${spanText}`);
            }
        }

        // METHOD 3: Find all target parameters in URLs
        const allTargetsRegex = /scene=bio_url[^"]*?target=([^"&]+)/g;
        while ((match = allTargetsRegex.exec(htmlContent)) !== null) {
            const targetDecoded = decodeURIComponent(match[1]);
            const targetPattern = new RegExp(`target=${match[1].replace(/[.*+?^$\\{}()|[\\]\\\\]/g, '\\\\$&')}[^>]*>.*?<span[^>]*>([^<]+)<\/span>`, 's');
            const textMatch = htmlContent.match(targetPattern);
            const linkText = textMatch ? textMatch[1] : targetDecoded;
            socialLinks.add(`Link: ${linkText} - ${targetDecoded}`);
        }

        // METHOD 4: Extract bioLink links from JSON
        const bioLinkPattern = /"bioLink":{"link":"([^"]+)","risk":(\d+)}/g;
        while ((match = bioLinkPattern.exec(htmlContent)) !== null) {
            const cleanLink = match[1].replace(/\\u002F/g, '/');
            socialLinks.add(`💎 **${cleanLink}**: \`${cleanLink}\``);
        }

        // Shared links
        const sharedLinksPattern = /"shareUrl":"([^"]+)"/g;
        while ((match = sharedLinksPattern.exec(htmlContent)) !== null) {
            const cleanUrl = match[1].replace(/\\u002F/g, '/');
            socialLinks.add(`💎 **${cleanUrl}**: \`${cleanUrl}\``);
        }

        // DivShareLinks
        const shareLinksDivPattern = /<div[^>]*class="[^"]*DivShareLinks[^"]*"[^>]*>(.*?)<\/div>/gs;
        while ((match = shareLinksDivPattern.exec(htmlContent)) !== null) {
            const divContent = match[1];
            const divLinksRegex = /<a[^>]*href="[^"]*scene=bio_url[^"]*target=([^"&]+)"[^>]*>.*?<span[^>]*class="[^"]*SpanLink[^"]*">([^<]+)<\/span>/gs;
            let linkMatch;
            while ((linkMatch = divLinksRegex.exec(divContent)) !== null) {
                const targetDecoded = decodeURIComponent(linkMatch[1]);
                const linkText = linkMatch[2];
                socialLinks.add(`💎 **${linkText}**: \`${targetDecoded}\``);
            }
        }

        // Specific combination of ABioLink + SpanLink
        const biolinkMatchesRegex = /class="[^"]*ABioLink[^"]*"[^>]*>.*?<span[^>]*class="[^"]*SpanLink[^"]*">([^<]+)<\/span>/gs;
        while ((match = biolinkMatchesRegex.exec(htmlContent)) !== null) {
            const spanText = match[1];
            socialLinks.add(`Link: ${spanText} - ${spanText}`);
        }

        // METHOD 5: Other specific platforms in bio
        const igMatch = signature.match(/[iI][gG]:\s*@?([a-zA-Z0-9._]+)/);
        if (igMatch) socialLinks.add(`Instagram: @${igMatch[1]}`);

        const socialPatterns = {
            snapchat: /([sS][cC]|[sS]napchat):\s*@?([a-zA-Z0-9._]+)/,
            twitter: /([tT]witter|[xX]):\s*@?([a-zA-Z0-9._]+)/,
            facebook: /[fF][bB]:\s*@?([a-zA-Z0-9._]+)/,
            youtube: /([yY][tT]|[yY]outube):\s*@?([a-zA-Z0-9._]+)/,
            telegram: /[tT]elegram:\s*@?([a-zA-Z0-9._]+)/
        };

        for (const [platform, pattern] of Object.entries(socialPatterns)) {
            const pMatch = signature.match(pattern);
            if (pMatch) {
                const username = pMatch[2] ? pMatch[2] : pMatch[1];
                if (platform === 'snapchat') socialLinks.add(`Snapchat: ${username}`);
                else if (platform === 'twitter') socialLinks.add(`Twitter/X: @${username}`);
                else if (platform === 'facebook') socialLinks.add(`Facebook: ${username}`);
                else if (platform === 'youtube') socialLinks.add(`YouTube: ${username}`);
                else if (platform === 'telegram') socialLinks.add(`Telegram: @${username}`);
            }
        }

        const emailMatch = signature.match(/[\w.+-]+@[\w-]+\.[\w.-]+/);
        if (emailMatch) socialLinks.add(`Email: ${emailMatch[0]}`);

        info.socialLinks = Array.from(socialLinks);

        return info;
    } catch (error) {
        console.error("Failed to fetch TikTok profile", error);
        return null;
    }
}

// CLI Execution Block
// Checking if run directly (CommonJS process) or ESM trick
const isCLI = typeof require !== 'undefined' && require.main === module;
// Additional check for node execution
const isDirectlyExecuted = typeof process !== 'undefined' && process.argv && process.argv[1] && process.argv[1].endsWith('TikTok.ts');

if (isCLI || isDirectlyExecuted) {
    const args = process.argv.slice(2);
    if (args.length === 0 || args.includes('--help')) {
        console.log("Usage: npx tsx TikTok.ts <username> [--by_id]");
        process.exit(0);
    }

    const byId = args.includes('--by_id');
    const identifier = args.filter(a => a !== '--by_id')[0];

    if (!identifier) {
        console.error("Please provide a username or user ID.");
        process.exit(1);
    }

    getTikTokUserInfo(identifier, byId).then(info => {
        if (!info) {
            process.exit(1);
        }
        
        console.log("\\n=== User Information ===");
        console.log(`User ID: ${info.userId}`);
        console.log(`Username: ${info.uniqueId}`);
        console.log(`Nickname: ${info.nickname}`);
        console.log(`Verified: ${info.verified}`);
        console.log(`Private Account: ${info.privateAccount}`);
        console.log(`Region: ${info.region}`);
        console.log(`Followers: ${info.followers}`);
        console.log(`Following: ${info.following}`);
        console.log(`Likes: ${info.likes}`);
        console.log(`Videos: ${info.videos}`);
        console.log(`Friends: ${info.friendCount}`);
        console.log(`Heart: ${info.heart}`);
        console.log(`Digg Count: ${info.diggCount}`);
        console.log(`SecUid: ${info.secUid}`);
        
        console.log("\\n=== Biography ===");
        console.log(info.signature.replace(/\\n/g, '\\n'));
        
        if (info.socialLinks.length > 0) {
            console.log("\\n=== Social Links ===");
            for (const link of info.socialLinks) {
                console.log(link);
            }
        } else {
            console.log("\\nNo social links found.");
        }
        
        console.log(`\\nTikTok Profile: https://www.tiktok.com/@${info.uniqueId}`);
        console.log(`Profile Image Reference: ${info.profileUrl}`);
    });
}
