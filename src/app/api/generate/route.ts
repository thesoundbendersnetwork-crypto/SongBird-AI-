import { NextResponse } from 'next/server';
import fs from 'fs';
import path from 'path';

export const dynamic = 'force-dynamic';

function getAudioFromPublicDatabase(tags: string = "", prompt: string = "") {
  try {
    const dbPath = path.join(process.cwd(), 'public', 'audio-database.json');
    if (fs.existsSync(dbPath)) {
      const content = fs.readFileSync(dbPath, 'utf8');
      const db = JSON.parse(content);
      if (db.tracks && db.tracks.length > 0) {
        const query = `${tags} ${prompt}`.toLowerCase();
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
    audioUrl: "/audio/midnight_horizon.wav",
    image: "https://picsum.photos/seed/horizon/400/400"
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const track = getAudioFromPublicDatabase(body.tags || "", body.prompt || body.gpt_description_prompt || "");

    const mockResponse = {
      id: "suno_" + Date.now(),
      status: "submitted",
      clips: [
        {
          id: "clip_" + Date.now() + "_1",
          video_url: "",
          audio_url: track.audioUrl,
          image_url: track.image || ("https://picsum.photos/seed/" + Date.now() + "/400/400"),
          image_large_url: track.image || ("https://picsum.photos/seed/" + Date.now() + "/800/800"),
          title: body.title || track.title || "Custom AI Song",
          major_model_version: body.mv || "v3",
          model_name: body.mv || "chirp-v3-0",
          metadata: {
            tags: body.tags || track.genre || "Pop",
            prompt: body.prompt || "",
            gpt_description_prompt: body.gpt_description_prompt || "",
            audio_prompt_id: null,
            history: null,
            concat_history: null,
            type: "gen",
            duration: 120.0,
            refund_credits: false,
            error_type: null,
            error_message: null
          }
        }
      ]
    };

    return NextResponse.json(mockResponse);
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Failed to generate" }, { status: 500 });
  }
}
