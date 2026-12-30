"use server";

import { createClient } from "@supabase/supabase-js";

export type CmsSectionKey = "company" | "faq" | "portfolio" | "calc" | "popup";

export interface CmsSettingsBundle {
  company?: Record<string, any> | null;
  faq?: any[] | null;
  portfolio?: any[] | null;
  calc?: Record<string, any> | null;
  popup?: Record<string, any> | null;
}

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || "";
const supabaseServiceKey =
  process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || "";

function getSupabase() {
  if (!supabaseUrl || !supabaseServiceKey) return null;
  return createClient(supabaseUrl, supabaseServiceKey);
}

const SECTION_KEYS: CmsSectionKey[] = ["company", "faq", "portfolio", "calc", "popup"];

function toLotNo(section: CmsSectionKey) {
  return `CMS_${section.toUpperCase()}`;
}

/**
 * Supabase에서 홈페이지(BEANSHEAL Connect) CMS 설정 전체 조회
 * 1차: cms_settings 테이블, 2차 폴백: ecount_inventory (status = 'CMS_SETTINGS')
 */
export async function getAllCmsSettingsFromSupabase(): Promise<{
  success: boolean;
  data: CmsSettingsBundle;
  error?: string;
}> {
  try {
    const supabase = getSupabase();
    if (!supabase) {
      return { success: false, data: {}, error: "Supabase 환경변수가 설정되지 않았습니다." };
    }

    // 1차: cms_settings 테이블 시도
    const { data: primaryData, error: primaryErr } = await supabase
      .from("cms_settings")
      .select("key, value")
      .in("key", SECTION_KEYS);

    if (!primaryErr && primaryData) {
      const bundle: CmsSettingsBundle = {};
      for (const row of primaryData as Array<{ key: string; value: any }>) {
        if (SECTION_KEYS.includes(row.key as CmsSectionKey)) {
          bundle[row.key as CmsSectionKey] = row.value;
        }
      }
      return { success: true, data: bundle };
    }

    // 2차 폴백: ecount_inventory (status = 'CMS_SETTINGS')
    const { data: fallbackData, error: fallbackErr } = await supabase
      .from("ecount_inventory")
      .select("lot_no, expiry_date")
      .eq("status", "CMS_SETTINGS");

    if (!fallbackErr && fallbackData) {
      const bundle: CmsSettingsBundle = {};
      for (const row of fallbackData as Array<{ lot_no?: string; expiry_date?: string }>) {
        const lot = String(row.lot_no || "");
        if (!lot.startsWith("CMS_")) continue;
        const key = lot.slice(4).toLowerCase() as CmsSectionKey;
        if (!SECTION_KEYS.includes(key)) continue;
        try {
          bundle[key] = row.expiry_date ? JSON.parse(row.expiry_date) : null;
        } catch {
          // ignore malformed json
        }
      }
      return { success: true, data: bundle };
    }

    return {
      success: false,
      data: {},
      error: fallbackErr?.message || primaryErr?.message || "CMS 조회 실패",
    };
  } catch (e: any) {
    console.error("[getAllCmsSettingsFromSupabase error]:", e);
    return { success: false, data: {}, error: e?.message || "CMS 조회 오류" };
  }
}

/**
 * Supabase에 특정 CMS 섹션 영구 저장
 * 1차: cms_settings 테이블, 2차 폴백: ecount_inventory (status = 'CMS_SETTINGS')
 */
export async function saveCmsSectionToSupabase(
  section: CmsSectionKey,
  data: any
): Promise<{ success: boolean; error?: string }> {
  try {
    const supabase = getSupabase();
    if (!supabase) {
      return { success: false, error: "Supabase 환경변수가 설정되지 않았습니다." };
    }

    // 1차: cms_settings 테이블 시도
    const { error: upsertErr } = await supabase.from("cms_settings").upsert(
      {
        key: section,
        value: data,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "key" }
    );

    if (!upsertErr) {
      return { success: true };
    }

    // 2차 폴백: ecount_inventory (status = 'CMS_SETTINGS')
    const lotNo = toLotNo(section);
    const { error: delErr } = await supabase
      .from("ecount_inventory")
      .delete()
      .eq("status", "CMS_SETTINGS")
      .eq("lot_no", lotNo);

    if (delErr) {
      return { success: false, error: delErr.message };
    }

    const { error: insErr } = await supabase.from("ecount_inventory").insert({
      item_name: `CMS:${section}`,
      lot_no: lotNo,
      quantity: 1,
      expiry_date: JSON.stringify(data),
      status: "CMS_SETTINGS",
    });

    if (insErr) {
      return { success: false, error: insErr.message };
    }

    return { success: true };
  } catch (e: any) {
    console.error("[saveCmsSectionToSupabase error]:", e);
    return { success: false, error: e?.message || "CMS 저장 오류" };
  }
}
