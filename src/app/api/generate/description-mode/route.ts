import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

function getAudioFromPublicDatabase(prompt: string = "") {
  try {
    const dbPath = path.join(process.cwd(), 'public', 'audio-database.json');
    if (fs.existsSync(dbPath)) {
      const content = fs.readFileSync(dbPath, 'utf8');
      const db = JSON.parse(content);
      if (db.tracks && db.tracks.length > 0) {
        const query = prompt.toLowerCase();
        const found = db.tracks.find((t: any) => 
          query.includes(t.genre?.toLowerCase()) || 
          (t.tags && t.tags.some((tag: string) => query.includes(tag.toLowerCase())))
        );
        if (found) return found;
        const index = Math.abs(prompt.length) % db.tracks.length;
        return db.tracks[index] || db.tracks[0];
      }
    }
  } catch (e) {
    console.error("Error reading audio database:", e);
  }
  return {
    audioUrl: "/audio/synthwave_sunset.wav",
    image: "https://picsum.photos/seed/sunset/400/400"
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const track = getAudioFromPublicDatabase(body.gpt_description_prompt || "");

    const mockResponse = {
      id: "suno_desc_" + Date.now(),
      status: "submitted",
      clips: [
        {
          id: "clip_desc_" + Date.now(),
          audio_url: track.audioUrl,
          image_url: track.image || ("https://picsum.photos/seed/" + Date.now() + "/400/400"),
          title: track.title || "Description Mode Song",
          model_name: body.mv || "chirp-v3-0",
          metadata: {
            gpt_description_prompt: body.gpt_description_prompt || "",
            make_instrumental: body.make_instrumental || false,
          }
        }
      ]
    };
    return NextResponse.json(mockResponse);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed" }, { status: 500 });
  }
}
