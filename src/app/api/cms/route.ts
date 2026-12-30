import { NextResponse } from "next/server";
import { getAllCmsSettingsFromSupabase } from "@/app/actions/cmsActions";

export const dynamic = "force-dynamic";

export async function GET() {
  const res = await getAllCmsSettingsFromSupabase();
  return NextResponse.json(
    {
      success: res.success,
      data: res.data || {},
      error: res.error,
    },
    {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, proxy-revalidate",
      },
    }
  );
}
