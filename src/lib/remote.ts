"use client";

// Supabase 연결. 환경 변수가 없으면 null → 앱은 이 기기에만 저장하는 "혼자 모드"로 동작한다.
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { AppState } from "./types";

const URL = process.env.NEXT_PUBLIC_SUPABASE_URL;
const KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

let client: SupabaseClient | null | undefined;

export function getSupabase(): SupabaseClient | null {
  if (client !== undefined) return client;
  client = URL && KEY ? createClient(URL, KEY, { auth: { persistSession: true, autoRefreshToken: true } }) : null;
  return client;
}

export const TABLE = "family_state";

export type RemoteRow = { state: AppState; version: number };

/** 가족 기록 한 줄 읽기 (없으면 null) */
export async function fetchRow(sb: SupabaseClient, owner: string): Promise<RemoteRow | null> {
  const { data, error } = await sb.from(TABLE).select("state, version").eq("owner", owner).maybeSingle();
  if (error) throw error;
  return data as RemoteRow | null;
}

/** 처음 로그인한 가족 계정이면 기본 기록을 만든다 */
export async function insertRow(sb: SupabaseClient, owner: string, state: AppState): Promise<RemoteRow> {
  const { data, error } = await sb.from(TABLE).insert({ owner, state, version: 1 }).select("state, version").single();
  if (error) {
    // 다른 기기가 먼저 만들었으면 그걸 읽는다
    const existing = await fetchRow(sb, owner);
    if (existing) return existing;
    throw error;
  }
  return data as RemoteRow;
}

/**
 * version 이 그대로일 때만 저장한다 (다른 기기가 먼저 저장했으면 false).
 * 덮어쓰기 사고를 막기 위한 확인.
 */
export async function saveRow(sb: SupabaseClient, owner: string, state: AppState, expectedVersion: number): Promise<boolean> {
  const { data, error } = await sb
    .from(TABLE)
    .update({ state, version: expectedVersion + 1, updated_at: new Date().toISOString() })
    .eq("owner", owner)
    .eq("version", expectedVersion)
    .select("version");
  if (error) throw error;
  return (data?.length ?? 0) > 0;
}
