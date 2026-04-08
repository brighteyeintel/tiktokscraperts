# TikTok Scraper

This is a TypeScript adaptation of the TikTok profile scraper. It fetches public profile data natively in Node.js without downloading the profile picture to disk. Instead, the image URL is returned with the metadata.

The scraper functions primarily by requesting a TikTok user's page and extracting structured data directly from the HTML source. It is contained entirely in `TikTok.ts`, allowing you to drop it into another project and use the extraction function independently.

## Run from the Command Line

You can run this script directly on your machine using `npx` (which comes with Node.js) combined with `tsx` (a TypeScript execution environment), eliminating the need to set up a `package.json` or pre-compile it.

```bash
npx tsx TikTok.ts <username>
```

**Example:**
```bash
npx tsx TikTok.ts tomsguide
```

**Run by User ID instead of username:**
```bash
npx tsx TikTok.ts <user_id> --by_id
```

## Import and Use Programmatically

Because the scraping logic is separated from the command line execution code, you can import it into another system or software project easily.

```typescript
import { getTikTokUserInfo, TikTokUserInfo } from './TikTok.ts';

async function fetchProfile() {
    const userInfo: TikTokUserInfo | null = await getTikTokUserInfo('tomsguide');
    
    if (userInfo) {
        console.log(`User has ${userInfo.followers} followers.`);
        console.log(`Profile image URL is located at: ${userInfo.profileUrl}`);
    }
}
```

### Returned Data

The function returns a `TikTokUserInfo` object with the following properties:

- `userId` (string)
- `uniqueId` (string)
- `nickname` (string)
- `followers` (number)
- `following` (number)
- `likes` (number)
- `videos` (number)
- `signature` (string)
- `verified` (boolean)
- `secUid` (string)
- `commentSetting` (number)
- `privateAccount` (boolean)
- `region` (string)
- `heart` (number)
- `diggCount` (number)
- `friendCount` (number)
- `profileUrl` (string)
- `socialLinks` (array of strings)
