"use client";

import React, { useState, useEffect, useMemo, useRef } from "react";
import {
  getWorkSchedule,
  saveWorkSchedule,
  deleteWorkSchedule,
  deleteAllWorkSchedules,
  type ScheduleEmployeeRow,
} from "@/app/actions/workScheduleActions";
import {
  getScheduleRosterProfiles,
  createProfileForSchedule,
  updateProfileFromSchedule,
  excludeProfileFromSchedule,
  syncScheduleRosterFromRows,
} from "@/app/actions/scheduleRosterActions";
import { mergeRosterWithScheduleRows } from "@/lib/scheduleRosterMerge";
import { profileDeptToScheduleGroup, SCHEDULE_GROUP_OPTIONS } from "@/lib/departmentNormalize";
import {
  parseWorkScheduleExcel,
  overlayExcelShiftsOnRows,
  type ParseWorkScheduleExcelResult,
} from "@/lib/parseWorkScheduleExcel";
import { useIsMobile } from "@/hooks/useMediaQuery";

export type ShiftCodeInfo = {
  code: string;
  name: string;
  hours?: string;
  category: "leave" | "shiftA" | "shiftB" | "shiftC" | "shiftD" | "shiftE";
  badgeClass: string;
  workHours: number;
};

export const SHIFT_CODES: Record<string, ShiftCodeInfo> = {
  BE: { code: "BE", name: "휴무", hours: "-", category: "leave", badgeClass: "bg-slate-200/90 text-slate-700 font-bold border border-slate-300", workHours: 0 },
  ML: { code: "ML", name: "월차", hours: "-", category: "leave", badgeClass: "bg-[#E6F4EA] text-[#137333] font-bold border border-[#A8DADC]", workHours: 0 },
  AL: { code: "AL", name: "연차", hours: "-", category: "leave", badgeClass: "bg-[#DCFCE7] text-[#15803D] font-bold border border-[#86EFAC]", workHours: 0 },
  MO: { code: "MO", name: "오전반차", hours: "-", category: "leave", badgeClass: "bg-[#FEF3C7] text-[#92400E] font-bold border border-[#FDE68A]", workHours: 4 },
  AO: { code: "AO", name: "오후반차", hours: "-", category: "leave", badgeClass: "bg-[#FFEDD5] text-[#C2410C] font-bold border border-[#FDBA74]", workHours: 4 },
  SL: { code: "SL", name: "병가", hours: "-", category: "leave", badgeClass: "bg-[#FEE2E2] text-[#B91C1C] font-bold border border-[#FCA5A5]", workHours: 0 },
  PL: { code: "PL", name: "유급휴가", hours: "-", category: "leave", badgeClass: "bg-[#FCE7F3] text-[#BE185D] font-bold border border-[#F472B6]", workHours: 8 },
  BT: { code: "BT", name: "출장", hours: "-", category: "leave", badgeClass: "bg-[#E0F2FE] text-[#0369A1] font-bold border border-[#7DD3FC]", workHours: 8 },
  OL: { code: "OL", name: "예비군/민방위", hours: "-", category: "leave", badgeClass: "bg-[#F1F5F9] text-[#475569] font-bold border border-[#CBD5E1]", workHours: 8 },
  RW: { code: "RW", name: "재택근무", hours: "-", category: "leave", badgeClass: "bg-[#E6FCF5] text-[#0CA678] font-bold border border-[#6EE7B7]", workHours: 8 },
  "?": { code: "?", name: "미정", hours: "-", category: "leave", badgeClass: "bg-[#F4F4F5] text-[#71717A] font-bold border border-[#E4E4E7]", workHours: 0 },

  A1: { code: "A1", name: "조근1", hours: "06:00~15:00", category: "shiftA", badgeClass: "bg-[#F4F4F5] text-[#27272A] font-semibold", workHours: 8 },
  A2: { code: "A2", name: "조근2", hours: "07:00~16:00", category: "shiftA", badgeClass: "bg-[#F4F4F5] text-[#27272A] font-semibold", workHours: 8 },
  A3: { code: "A3", name: "조근3", hours: "08:00~17:00", category: "shiftA", badgeClass: "bg-[#F4F4F5] text-[#27272A] font-semibold", workHours: 8 },
  A4: { code: "A4", name: "주간정속", hours: "09:00~18:00", category: "shiftA", badgeClass: "bg-[#F4F4F5] text-[#27272A] font-semibold", workHours: 8 },
  A5: { code: "A5", name: "주근5", hours: "10:00~19:00", category: "shiftA", badgeClass: "bg-[#F4F4F5] text-[#27272A] font-semibold", workHours: 8 },
  A6: { code: "A6", name: "주근6", hours: "11:00~20:00", category: "shiftA", badgeClass: "bg-amber-50 text-amber-800 font-bold border border-amber-200", workHours: 8 },
  A7: { code: "A7", name: "주근7", hours: "12:00~21:00", category: "shiftA", badgeClass: "bg-amber-50 text-amber-800 font-bold border border-amber-200", workHours: 8 },
  A8: { code: "A8", name: "석근8", hours: "13:00~22:00", category: "shiftA", badgeClass: "bg-amber-50 text-amber-800 font-bold border border-amber-200", workHours: 8 },
  A9: { code: "A9", name: "야근9", hours: "14:00~23:00", category: "shiftA", badgeClass: "bg-amber-50 text-amber-800 font-bold border border-amber-200", workHours: 8 },
  A10: { code: "A10", name: "야근10", hours: "15:00~24:00", category: "shiftA", badgeClass: "bg-amber-50 text-amber-800 font-bold border border-amber-200", workHours: 8 },
  A11: { code: "A11", name: "철야11", hours: "16:00~01:00", category: "shiftA", badgeClass: "bg-amber-50 text-amber-800 font-bold border border-amber-200", workHours: 8 },
  A12: { code: "A12", name: "철야12", hours: "17:00~02:00", category: "shiftA", badgeClass: "bg-amber-50 text-amber-800 font-bold border border-amber-200", workHours: 8 },
  A13: { code: "A13", name: "철야13", hours: "18:00~03:00", category: "shiftA", badgeClass: "bg-slate-200 text-slate-800 font-bold border border-slate-300", workHours: 8 },
};

export const MASTER_LEGEND_GRID = {
  shiftA: [
    { code: "A1", time: "06:00~15:00", highlight: false },
    { code: "A2", time: "07:00~16:00", highlight: false },
    { code: "A3", time: "08:00~17:00", highlight: false },
    { code: "A4", time: "09:00~18:00", highlight: false },
    { code: "A5", time: "10:00~19:00", highlight: false },
    { code: "A6", time: "11:00~20:00", highlight: true },
    { code: "A7", time: "12:00~21:00", highlight: true },
    { code: "A8", time: "13:00~22:00", highlight: true },
    { code: "A9", time: "14:00~23:00", highlight: true },
    { code: "A10", time: "15:00~24:00", highlight: true },
    { code: "A11", time: "16:00~01:00", highlight: true },
    { code: "A12", time: "17:00~02:00", highlight: true },
    { code: "A13", time: "18:00~03:00", highlight: false },
  ],
  shiftB: [
    { code: "B1", time: "06:00~16:00", highlight: false },
    { code: "B2", time: "07:00~17:00", highlight: false },
    { code: "B3", time: "08:00~18:00", highlight: false },
    { code: "B4", time: "09:00~19:00", highlight: false },
    { code: "B5", time: "10:00~20:00", highlight: false },
    { code: "B6", time: "11:00~21:00", highlight: true },
    { code: "B7", time: "12:00~22:00", highlight: true },
    { code: "B8", time: "13:00~23:00", highlight: true },
    { code: "B9", time: "14:00~24:00", highlight: true },
    { code: "B10", time: "15:00~01:00", highlight: true },
  ],
  shiftC: [
    { code: "C1", time: "06:00~17:00", highlight: false },
    { code: "C2", time: "07:00~18:00", highlight: false },
    { code: "C3", time: "08:00~19:00", highlight: false },
    { code: "C4", time: "09:00~20:00", highlight: false },
    { code: "C5", time: "10:00~21:00", highlight: false },
    { code: "C6", time: "11:00~22:00", highlight: true },
    { code: "C7", time: "12:00~23:00", highlight: true },
    { code: "C8", time: "13:00~24:00", highlight: true },
    { code: "C9", time: "14:00~01:00", highlight: true },
    { code: "C10", time: "15:00~02:00", highlight: true },
  ],
  shiftD: [
    { code: "D1", time: "06:00~18:00", highlight: false },
    { code: "D2", time: "07:00~19:00", highlight: false },
    { code: "D3", time: "08:00~20:00", highlight: false },
    { code: "D4", time: "09:00~21:00", highlight: false },
    { code: "D5", time: "10:00~22:00", highlight: false },
    { code: "D6", time: "11:00~23:00", highlight: true },
    { code: "D7", time: "12:00~24:00", highlight: true },
    { code: "D8", time: "13:00~01:00", highlight: true },
    { code: "D9", time: "14:00~02:00", highlight: true },
    { code: "D10", time: "15:00~03:00", highlight: true },
    { code: "D11", time: "16:00~04:00", highlight: false },
    { code: "D12", time: "17:00~05:00", highlight: false },
    { code: "D13", time: "18:00~06:00", highlight: false },
  ],
  shiftE: [
    { code: "E1", time: "06:00~19:00", highlight: false },
    { code: "E2", time: "07:00~20:00", highlight: false },
    { code: "E3", time: "08:00~21:00", highlight: false },
    { code: "E4", time: "09:00~22:00", highlight: false },
    { code: "E5", time: "10:00~23:00", highlight: false },
    { code: "E6", time: "11:00~24:00", highlight: true },
    { code: "E7", time: "12:00~01:00", highlight: true },
    { code: "E8", time: "13:00~02:00", highlight: true },
    { code: "E9", time: "14:00~03:00", highlight: true },
    { code: "E10", time: "15:00~04:00", highlight: true },
    { code: "E11", time: "16:00~05:00", highlight: false },
    { code: "E12", time: "17:00~06:00", highlight: false },
    { code: "E13", time: "18:00~07:00", highlight: false },
  ],
  leaveCodes: [
    { code: "BE", name: "휴무", badge: "bg-slate-200/90 text-slate-700 font-bold border border-slate-300" },
    { code: "ML", name: "월차", badge: "bg-[#E6F4EA] text-[#137333] font-bold border border-[#A8DADC]" },
    { code: "AL", name: "연차", badge: "bg-[#DCFCE7] text-[#15803D] font-bold border border-[#86EFAC]" },
    { code: "MO", name: "오전반차", badge: "bg-[#FEF3C7] text-[#92400E] font-bold border border-[#FDE68A]" },
    { code: "AO", name: "오후반차", badge: "bg-[#FFEDD5] text-[#C2410C] font-bold border border-[#FDBA74]" },
    { code: "SL", name: "병가", badge: "bg-[#FEE2E2] text-[#B91C1C] font-bold border border-[#FCA5A5]" },
    { code: "PL", name: "유급휴가", badge: "bg-[#FCE7F3] text-[#BE185D] font-bold border border-[#F472B6]" },
    { code: "BT", name: "출장", badge: "bg-[#E0F2FE] text-[#0369A1] font-bold border border-[#7DD3FC]" },
    { code: "OL", name: "예비군/민방위", badge: "bg-[#F1F5F9] text-[#475569] font-bold border border-[#CBD5E1]" },
    { code: "RW", name: "재택근무", badge: "bg-[#E6FCF5] text-[#0CA678] font-bold border border-[#6EE7B7]" },
    { code: "?", name: "미정", badge: "bg-[#F4F4F5] text-[#71717A] font-bold border border-[#E4E4E7]" },
  ]
};

export function getShiftInfo(code: string): ShiftCodeInfo {
  if (SHIFT_CODES[code]) return SHIFT_CODES[code];
  const char = code.charAt(0);
  const num = parseInt(code.slice(1), 10);
  if (!isNaN(num)) {
    const baseHour = (5 + num) % 24;
    let dur = 8;
    if (char === "B") dur = 9;
    if (char === "C") dur = 10;
    if (char === "D") dur = 11;
    if (char === "E") dur = 12;
    const startH = String(baseHour).padStart(2, "0");
    const endH = String((baseHour + dur + 1) % 24).padStart(2, "0");
    const isHighlight = num >= 6 && num <= 10;
    return {
      code,
      name: `${char}계열 근무`,
      hours: `${startH}:00~${endH}:00`,
      category: `shift${char}` as any,
      badgeClass: isHighlight
        ? "bg-amber-50 text-amber-800 font-bold border border-amber-200"
        : "bg-[#F4F4F5] text-[#27272A] font-semibold",
      workHours: dur,
    };
  }
  return {
    code,
    name: code,
    hours: "-",
    category: "leave",
    badgeClass: "bg-[#F4F4F5] text-[#27272A] font-semibold",
    workHours: 0,
  };
}

function getAvatarBadge(name: string) {
  const initial = name.charAt(0).toUpperCase();
  const charCode = name.charCodeAt(0);
  const colorIndex = charCode % 6;
  const avatarColors = [
    "bg-[#E8F5E9] text-[#1B5E20]",
    "bg-slate-100 text-slate-700",
    "bg-[#F1F8F4] text-[#2E7D32]",
    "bg-slate-100 text-slate-600",
    "bg-[#E8F5E9] text-[#1B5E20]",
    "bg-slate-100 text-slate-700",
  ];
  return { initial, colorClass: avatarColors[colorIndex] };
}

function getTodayWeekNum(year: number, month: number): number {
  const today = new Date();
  if (today.getFullYear() === year && today.getMonth() + 1 === month) {
    const day = today.getDate();
    return Math.min(Math.ceil(day / 7), 5);
  }
  return 1;
}

function workScheduleCacheKey(yearMonth: string) {
  return `beansheal_work_schedule_${yearMonth}`;
}

function readCachedWorkSchedule(yearMonth: string): ScheduleEmployeeRow[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(workScheduleCacheKey(yearMonth));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeCachedWorkSchedule(yearMonth: string, rows: ScheduleEmployeeRow[]) {
  try {
    localStorage.setItem(workScheduleCacheKey(yearMonth), JSON.stringify(rows));
  } catch {
    /* ignore */
  }
}

const INITIAL_DEMO_DATA: ScheduleEmployeeRow[] = [
  { id: "1", name: "정성영", group: "생산팀", shifts: { "1": "A4", "2": "A4", "3": "A8", "4": "A3", "5": "A8", "6": "AL", "7": "AL", "8": "A4", "9": "A4", "10": "A4", "11": "A4", "12": "A4", "13": "A3", "14": "AL", "15": "BE", "16": "BE" } },
  { id: "2", name: "임화랑", group: "생산팀", shifts: { "1": "BE", "2": "BE", "3": "AL", "4": "A3", "5": "A4", "6": "A4", "7": "AL", "8": "BE", "9": "BE", "10": "A4", "11": "A3", "12": "A4", "13": "A8", "14": "AL", "15": "BE", "16": "BE" } },
  { id: "3", name: "이상은", group: "생산팀", shifts: { "1": "BE", "2": "BE", "3": "A8", "4": "A4", "5": "A3", "6": "A4", "7": "AL", "8": "BE", "9": "BE", "10": "AL", "11": "AL", "12": "A4", "13": "A3", "14": "A8", "15": "BE", "16": "BE" } },
  { id: "4", name: "주재훈", group: "생산팀", shifts: { "1": "A4", "2": "A4", "3": "A4", "4": "A4", "5": "AL", "6": "A3", "7": "A4", "8": "A4", "9": "A4", "10": "A8", "11": "AL", "12": "A4", "13": "A4", "14": "A3", "15": "BE", "16": "BE" } },
  { id: "5", name: "유광성", group: "생산팀", shifts: { "1": "BE", "2": "BE", "3": "A3", "4": "A4", "5": "A4", "6": "A4", "7": "AL", "8": "BE", "9": "BE", "10": "A8", "11": "A8", "12": "A4", "13": "AL", "14": "A3", "15": "BE", "16": "BE" } },
  { id: "6", name: "유희정", group: "생산팀", shifts: { "1": "BE", "2": "BE", "3": "A8", "4": "AL", "5": "A8", "6": "A3", "7": "A4", "8": "BE", "9": "BE", "10": "AL", "11": "AL", "12": "A4", "13": "A8", "14": "AL", "15": "BE", "16": "BE" } },
  { id: "7", name: "김종대", group: "생산팀", shifts: { "1": "A4", "2": "A4", "3": "A8", "4": "A4", "5": "A3", "6": "AL", "7": "A4", "8": "A4", "9": "A4", "10": "A3", "11": "A3", "12": "A8", "13": "A8", "14": "A8", "15": "BE", "16": "BE" } },
  { id: "8", name: "유승훈", group: "생산팀", shifts: { "1": "BE", "2": "BE", "3": "A4", "4": "A3", "5": "A3", "6": "A8", "7": "A8", "8": "BE", "9": "BE", "10": "A4", "11": "A4", "12": "A3", "13": "AL", "14": "A3", "15": "BE", "16": "BE" } },
  { id: "9", name: "방세원", group: "생산팀", shifts: { "1": "BE", "2": "BE", "3": "A3", "4": "A4", "5": "AL", "6": "A8", "7": "A8", "8": "BE", "9": "BE", "10": "A8", "11": "AL", "12": "AL", "13": "A4", "14": "A4", "15": "BE", "16": "BE" } },
  { id: "10", name: "김학찬", group: "품질팀", shifts: { "1": "A4", "2": "A4", "3": "A3", "4": "AL", "5": "A4", "6": "A3", "7": "A4", "8": "A4", "9": "A4", "10": "A4", "11": "A3", "12": "A4", "13": "AL", "14": "A4", "15": "BE", "16": "BE" } },
  { id: "11", name: "최봉구", group: "품질팀", shifts: { "1": "BE", "2": "BE", "3": "A8", "4": "A4", "5": "AL", "6": "A3", "7": "A8", "8": "BE", "9": "BE", "10": "AL", "11": "AL", "12": "AL", "13": "A8", "14": "A4", "15": "BE", "16": "BE" } },
  { id: "12", name: "강다현", group: "품질팀", shifts: { "1": "BE", "2": "BE", "3": "A4", "4": "A3", "5": "A8", "6": "A4", "7": "A8", "8": "BE", "9": "BE", "10": "A3", "11": "A8", "12": "A4", "13": "A4", "14": "A8", "15": "BE", "16": "BE" } },
  { id: "13", name: "주미정", group: "영업팀", shifts: { "1": "A4", "2": "A4", "3": "A4", "4": "A4", "5": "A4", "6": "A3", "7": "A8", "8": "BE", "9": "BE", "10": "AL", "11": "A4", "12": "A4", "13": "A3", "14": "A4", "15": "BE", "16": "BE" } },
  { id: "14", name: "김대원", group: "영업팀", shifts: { "1": "A4", "2": "A4", "3": "AL", "4": "AL", "5": "A3", "6": "A8", "7": "A4", "8": "A4", "9": "A4", "10": "A4", "11": "AL", "12": "A8", "13": "A4", "14": "A4", "15": "BE", "16": "BE" } },
  { id: "15", name: "정선희", group: "경영지원팀", shifts: { "1": "BE", "2": "BE", "3": "A4", "4": "A3", "5": "A8", "6": "A4", "7": "A4", "8": "BE", "9": "BE", "10": "A3", "11": "A4", "12": "AL", "13": "A3", "14": "A8", "15": "BE", "16": "BE" } },
];

const DEFAULT_TOP_STAMPS_12 = ["A4", "A8", "A3", "A1", "A9", "BE", "AL", "MO", "AO", "SL", "BT", "RW"];

type WorkScheduleTableProps = {
  readOnly?: boolean;
};

export default function WorkScheduleTable({ readOnly = false }: WorkScheduleTableProps) {
  const isMobile = useIsMobile();
  const [showMobileTools, setShowMobileTools] = useState(false);
  const [currentYear, setCurrentYear] = useState(() => new Date().getFullYear());
  const [currentMonth, setCurrentMonth] = useState(() => new Date().getMonth() + 1);
  
  const [viewMode, setViewMode] = useState<"주간" | "월간" | "일간">("주간");
  const [selectedWeek, setSelectedWeek] = useState<number>(() => {
    const now = new Date();
    return getTodayWeekNum(now.getFullYear(), now.getMonth() + 1);
  });
  const [selectedDeptFilter, setSelectedDeptFilter] = useState<string>("전체");
  
  const [rows, setRows] = useState<ScheduleEmployeeRow[]>(() => {
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    return readCachedWorkSchedule(key);
  });
  const [loadingRows, setLoadingRows] = useState(() => {
    const now = new Date();
    const key = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}`;
    return readCachedWorkSchedule(key).length === 0;
  });
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);
  const [searchQuery, setSearchQuery] = useState("");

  // 시간표 설명 표 기본적으로 접어놓기 (false)
  const [showMasterGrid, setShowMasterGrid] = useState(false);

  // 12개 도장 선택 코드 + 드래그 앤 드롭 순서 변경 state
  const [customStamps, setCustomStamps] = useState<string[]>(DEFAULT_TOP_STAMPS_12);
  const [activeStampCode, setActiveStampCode] = useState<string>("A4");
  const [isStampMode, setIsStampMode] = useState<boolean>(false);
  const [isStampConfigOpen, setIsStampConfigOpen] = useState<boolean>(false);
  const [draggedStampIndex, setDraggedStampIndex] = useState<number | null>(null);

  // 🌟 요구사항 1: 사원명/부서 행 드래그 앤 드롭 실시간 시각적 인디케이터 state
  const [draggedEmpIndex, setDraggedEmpIndex] = useState<number | null>(null);
  const [dragOverEmpIndex, setDragOverEmpIndex] = useState<number | null>(null);

  // 사원별 스케줄 복사 클립보드 state
  const [copiedScheduleRow, setCopiedScheduleRow] = useState<ScheduleEmployeeRow | null>(null);

  // 사원별 패턴 적용 팝업 모달 state
  const [patternModalEmp, setPatternModalEmp] = useState<ScheduleEmployeeRow | null>(null);

  // 사원 정보 수정 모달 state
  const [editingEmpInfo, setEditingEmpInfo] = useState<ScheduleEmployeeRow | null>(null);
  const [editEmpName, setEditEmpName] = useState("");
  const [editEmpGroup, setEditEmpGroup] = useState("생산팀");

  // 새 사원 등록 모달 state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [newEmpName, setNewEmpName] = useState("");
  const [newEmpGroup, setNewEmpGroup] = useState("생산팀");

  // 엑셀 업로드 모달
  const excelInputRef = useRef<HTMLInputElement>(null);
  const [excelImport, setExcelImport] = useState<ParseWorkScheduleExcelResult | null>(null);
  const [excelFileName, setExcelFileName] = useState("");
  const [excelImporting, setExcelImporting] = useState(false);
  const [excelAddUnmatched, setExcelAddUnmatched] = useState(false);
  const [excelApplyMode, setExcelApplyMode] = useState<"current" | "all">("all");
  const [isDeleteDataOpen, setIsDeleteDataOpen] = useState(false);
  const [deletingData, setDeletingData] = useState(false);

  const [editingCell, setEditingCell] = useState<{
    empId: string;
    day: number;
    empName: string;
    currentCode: string;
  } | null>(null);

  const yearMonthKey = `${currentYear}-${String(currentMonth).padStart(2, "0")}`;

  // 데이터 로딩 — 캐시 먼저 표시, profiles(사용자관리)와 월간 shifts는 뒤에서 병합
  useEffect(() => {
    const cached = readCachedWorkSchedule(yearMonthKey);
    if (cached.length > 0) {
      setRows(cached);
      setLoadingRows(false);
    } else {
      setLoadingRows(true);
    }

    let cancelled = false;
    (async () => {
      try {
        const [scheduleRes, rosterRes] = await Promise.all([
          getWorkSchedule(yearMonthKey),
          getScheduleRosterProfiles(),
        ]);
        if (cancelled) return;

        let existingRows: ScheduleEmployeeRow[] = [];
        if (scheduleRes.success && scheduleRes.data && scheduleRes.data.length > 0) {
          existingRows = scheduleRes.data;
        } else if (cached.length > 0) {
          existingRows = cached;
        }

        const profiles = rosterRes.success ? rosterRes.data : [];
        let nextRows: ScheduleEmployeeRow[] = INITIAL_DEMO_DATA;
        if (profiles.length > 0) {
          nextRows = mergeRosterWithScheduleRows(profiles, existingRows, currentYear, currentMonth);
        } else if (existingRows.length > 0) {
          nextRows = existingRows;
        }

        setRows(nextRows);
        if (nextRows !== INITIAL_DEMO_DATA) {
          writeCachedWorkSchedule(yearMonthKey, nextRows);
        }
      } catch {
        if (!cancelled && cached.length === 0) setRows(INITIAL_DEMO_DATA);
      } finally {
        if (!cancelled) setLoadingRows(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [yearMonthKey, currentYear, currentMonth]);

  const handleExcelFilePick = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      setExcelImporting(true);
      const parsed = await parseWorkScheduleExcel(file);
      if (!parsed.months.length) {
        alert("엑셀에서 월간 근무표를 찾지 못했습니다. 시트명(1월, 2월…)과 이름/일자 형식을 확인해 주세요.");
        return;
      }
      setExcelFileName(file.name);
      setExcelImport(parsed);
      const hasCurrent = parsed.months.some((m) => m.yearMonth === yearMonthKey);
      setExcelApplyMode(hasCurrent ? "all" : "all");
    } catch (err: any) {
      alert(`엑셀 파싱 실패: ${err?.message || "알 수 없는 오류"}`);
    } finally {
      setExcelImporting(false);
    }
  };

  const handleApplyExcelImport = async () => {
    if (!excelImport) return;
    const targets =
      excelApplyMode === "current"
        ? excelImport.months.filter((m) => m.yearMonth === yearMonthKey)
        : excelImport.months;

    if (targets.length === 0) {
      alert(`현재 보고 있는 ${yearMonthKey} 시트가 엑셀에 없습니다. "전체 월 저장"을 선택하거나 월을 바꿔 주세요.`);
      return;
    }

    if (
      !confirm(
        excelApplyMode === "current"
          ? `${yearMonthKey} 스케줄을 엑셀 내용으로 덮어쓰고 저장할까요?`
          : `엑셀의 ${targets.length}개 월(${targets.map((t) => t.month + "월").join(", ")})을 모두 저장할까요?\n기존 월간 데이터가 덮어씌워집니다.`
      )
    ) {
      return;
    }

    setExcelImporting(true);
    try {
      const rosterRes = await getScheduleRosterProfiles();
      const profiles = rosterRes.success ? rosterRes.data || [] : [];
      let lastOverlaySummary = { matched: 0, unmatched: [] as string[] };

      for (const monthData of targets) {
        const existingRes = await getWorkSchedule(monthData.yearMonth);
        const existingRows =
          existingRes.success && existingRes.data?.length
            ? existingRes.data
            : monthData.yearMonth === yearMonthKey
              ? rows
              : [];

        const base =
          profiles.length > 0
            ? mergeRosterWithScheduleRows(
                profiles,
                existingRows,
                monthData.year,
                monthData.month
              )
            : existingRows.length > 0
              ? existingRows
              : [];

        const overlay = overlayExcelShiftsOnRows(base, monthData.employees, {
          addUnmatchedAsNew: excelAddUnmatched,
          defaultGroup: "생산팀",
        });

        lastOverlaySummary = {
          matched: overlay.matchedNames.length,
          unmatched: overlay.unmatchedExcelNames,
        };

        await saveWorkSchedule(monthData.yearMonth, overlay.rows);
        localStorage.setItem(
          `beansheal_work_schedule_${monthData.yearMonth}`,
          JSON.stringify(overlay.rows)
        );

        if (monthData.yearMonth === yearMonthKey) {
          setRows(overlay.rows);
        }
      }

      const unmatchedMsg =
        lastOverlaySummary.unmatched.length > 0
          ? `\n미매칭: ${lastOverlaySummary.unmatched.join(", ")}`
          : "";
      setSaveMsg({
        type: "success",
        text: `엑셀 ${targets.length}개월 반영 완료 (매칭 ${lastOverlaySummary.matched}명)${unmatchedMsg ? " · 일부 미매칭" : ""}`,
      });
      setExcelImport(null);
      setTimeout(() => setSaveMsg(null), 5000);
    } catch (err: any) {
      alert(`반영 실패: ${err?.message || "알 수 없는 오류"}`);
    } finally {
      setExcelImporting(false);
    }
  };

  const emptyMonthShifts = () => {
    const days = new Date(currentYear, currentMonth, 0).getDate();
    const shifts: Record<string, string> = {};
    for (let day = 1; day <= days; day++) shifts[String(day)] = "";
    return shifts;
  };

  const clearLocalScheduleCache = (onlyCurrentMonth: boolean) => {
    if (onlyCurrentMonth) {
      localStorage.removeItem(`beansheal_work_schedule_${yearMonthKey}`);
      return;
    }
    const toRemove: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key?.startsWith("beansheal_work_schedule_")) toRemove.push(key);
    }
    toRemove.forEach((key) => localStorage.removeItem(key));
  };

  const handleDeleteScheduleData = async (scope: "current" | "all") => {
    if (readOnly) return;

    setDeletingData(true);
    setSaveMsg(null);
    try {
      const clearedRows = rows.map((r) => ({ ...r, shifts: emptyMonthShifts() }));
      setRows(clearedRows);

      const res =
        scope === "current"
          ? await deleteWorkSchedule(yearMonthKey)
          : await deleteAllWorkSchedules();

      await saveWorkSchedule(yearMonthKey, clearedRows);
      clearLocalScheduleCache(scope === "current");

      if (res.success) {
        setSaveMsg({
          type: "success",
          text:
            scope === "current"
              ? `${yearMonthKey} 근무표 데이터를 삭제했습니다.`
              : "저장된 전체 월 근무표 데이터를 삭제했습니다.",
        });
      } else {
        setSaveMsg({
          type: "error",
          text: res.message || "삭제에 실패했습니다. 화면은 비웠으니 저장을 확인해 주세요.",
        });
      }
      setIsDeleteDataOpen(false);
    } catch {
      setSaveMsg({ type: "error", text: "근무표 데이터 삭제 중 오류가 발생했습니다." });
    } finally {
      setDeletingData(false);
      setTimeout(() => setSaveMsg(null), 4000);
    }
  };

  // 저장 실행
  const handleSave = async () => {
    setSaving(true);
    setSaveMsg(null);
    try {
      await syncScheduleRosterFromRows(rows);
      const res = await saveWorkSchedule(yearMonthKey, rows);
      localStorage.setItem(`beansheal_work_schedule_${yearMonthKey}`, JSON.stringify(rows));
      if (res.success) {
        setSaveMsg({
          type: "success",
          text: "스케줄·사원 목록이 사용자관리와 동기화되어 저장되었습니다.",
        });
      } else {
        setSaveMsg({ type: "success", text: "로컬 스토리지에 스케줄이 보관되었습니다." });
      }
    } catch {
      setSaveMsg({ type: "error", text: "스케줄 저장 중 오류가 발생했습니다." });
    } finally {
      setSaving(false);
      setTimeout(() => setSaveMsg(null), 3000);
    }
  };

  // 평일 A4 + 주말 BE 일괄 생성
  const handleGlobalAutoFill = () => {
    if (!confirm("전사 사원의 당월 평일을 'A4 (09~18)', 주말을 'BE (휴무)'로 일괄 생성하시겠습니까?")) return;
    const days = new Date(currentYear, currentMonth, 0).getDate();
    setRows((prev) =>
      prev.map((r) => {
        const nextShifts = { ...r.shifts };
        for (let day = 1; day <= days; day++) {
          const dateObj = new Date(currentYear, currentMonth - 1, day);
          const isWeekend = dateObj.getDay() === 0 || dateObj.getDay() === 6;
          nextShifts[String(day)] = isWeekend ? "BE" : "A4";
        }
        return { ...r, shifts: nextShifts };
      })
    );
  };

  // 사원 정보 수정 저장
  const handleSaveEmployeeInfo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingEmpInfo || !editEmpName.trim()) return;

    const profileId = editingEmpInfo.profileId || editingEmpInfo.id;
    const res = await updateProfileFromSchedule(profileId, editEmpName.trim(), editEmpGroup);
    if (!res.success) {
      alert(res.message || "사용자 정보 동기화에 실패했습니다.");
    }

    setRows((prev) =>
      prev.map((r) => {
        if (r.id === editingEmpInfo.id) {
          return {
            ...r,
            profileId,
            id: profileId,
            name: editEmpName.trim(),
            group: editEmpGroup,
          };
        }
        return r;
      })
    );
    setEditingEmpInfo(null);
  };

  // 🌟 요구사항 2: 사원 명확한 삭제 확인 팝업 안내
  const handleDeleteEmployee = async (empId: string, empName: string) => {
    if (readOnly) return;
    const isConfirmed = confirm(
      `[사원 삭제 확인]\n\n'${empName}' 사원을 스케줄표에서 제외하시겠습니까?\n\n(사용자관리 목록에는 유지되며, [스케줄 저장] 시 반영됩니다.)`
    );
    if (!isConfirmed) return;

    const row = rows.find((r) => r.id === empId);
    const profileId = row?.profileId || (empId.length > 20 ? empId : null);
    if (profileId) {
      await excludeProfileFromSchedule(profileId);
    }
    setRows((prev) => prev.filter((r) => r.id !== empId));
  };

  // 사원 등록
  const handleCreateEmployee = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newEmpName.trim()) return;

    const res = await createProfileForSchedule(newEmpName.trim(), newEmpGroup);
    if (!res.success || !res.profile) {
      alert(res.message || "사원 등록에 실패했습니다.");
      return;
    }

    const p = res.profile;
    const days = new Date(currentYear, currentMonth, 0).getDate();
    const newRow: ScheduleEmployeeRow = {
      id: p.id,
      profileId: p.id,
      name: p.full_name,
      group: profileDeptToScheduleGroup(p.department),
      shifts: {},
    };
    for (let day = 1; day <= days; day++) {
      const dateObj = new Date(currentYear, currentMonth - 1, day);
      if (dateObj.getDay() === 0 || dateObj.getDay() === 6) {
        newRow.shifts[String(day)] = "BE";
      } else {
        newRow.shifts[String(day)] = "A4";
      }
    }
    setRows((prev) => [...prev, newRow]);
    setNewEmpName("");
    setIsAddModalOpen(false);
  };

  // 사원별 패턴 템플릿 적용
  const applyPresetPattern = (empId: string, patternType: "day5" | "night5" | "shift2" | "day4_leave1" | "clear") => {
    const days = new Date(currentYear, currentMonth, 0).getDate();
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== empId) return r;
        const nextShifts = { ...r.shifts };
        for (let day = 1; day <= days; day++) {
          const dateObj = new Date(currentYear, currentMonth - 1, day);
          const dayOfWeek = dateObj.getDay();
          const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

          if (patternType === "clear") {
            delete nextShifts[String(day)];
          } else if (patternType === "day5") {
            nextShifts[String(day)] = isWeekend ? "BE" : "A4";
          } else if (patternType === "night5") {
            nextShifts[String(day)] = isWeekend ? "BE" : "A8";
          } else if (patternType === "shift2") {
            const weekNum = Math.ceil(day / 7);
            if (isWeekend) nextShifts[String(day)] = "BE";
            else nextShifts[String(day)] = weekNum % 2 === 1 ? "A1" : "A8";
          } else if (patternType === "day4_leave1") {
            if (isWeekend) nextShifts[String(day)] = "BE";
            else if (dayOfWeek === 5) nextShifts[String(day)] = "AL";
            else nextShifts[String(day)] = "A4";
          }
        }
        return { ...r, shifts: nextShifts };
      })
    );
    setPatternModalEmp(null);
  };

  // 사원 스케줄 복사 & 붙여넣기
  const handleCopyRow = (emp: ScheduleEmployeeRow) => {
    setCopiedScheduleRow(emp);
    alert(`'${emp.name}' 사원의 스케줄이 복사되었습니다.`);
  };

  const handlePasteRow = (targetEmpId: string, targetEmpName: string) => {
    if (!copiedScheduleRow) return;
    if (!confirm(`'${copiedScheduleRow.name}' 사원의 스케줄 패턴을 '${targetEmpName}' 사원에게 그대로 덮어쓰시겠습니까?`)) return;
    setRows((prev) =>
      prev.map((r) => {
        if (r.id === targetEmpId) {
          return { ...r, shifts: { ...copiedScheduleRow.shifts } };
        }
        return r;
      })
    );
  };

  const daysInMonth = useMemo(() => {
    return new Date(currentYear, currentMonth, 0).getDate();
  }, [currentYear, currentMonth]);

  const daysHeader = useMemo(() => {
    const arr = [];
    const dayNames = ["일", "월", "화", "수", "목", "금", "토"];
    for (let day = 1; day <= daysInMonth; day++) {
      const dateObj = new Date(currentYear, currentMonth - 1, day);
      const dayOfWeek = dateObj.getDay();
      const isSat = dayOfWeek === 6;
      const isSun = dayOfWeek === 0;
      arr.push({
        day,
        label: `${day}일`,
        dayName: dayNames[dayOfWeek],
        isSat,
        isSun,
      });
    }
    return arr;
  }, [currentYear, currentMonth, daysInMonth]);

  const dailyDistributionMap = useMemo(() => {
    const map: Record<number, { dayCount: number; nightCount: number; leaveCount: number }> = {};
    for (let day = 1; day <= daysInMonth; day++) {
      let dayCount = 0;
      let nightCount = 0;
      let leaveCount = 0;
      rows.forEach((r) => {
        const code = r.shifts[String(day)];
        if (!code) return;
        if (["BE", "AL", "ML", "MO", "AO", "SL", "PL", "BT", "OL", "RW"].includes(code)) {
          leaveCount += 1;
        } else if (["A8", "A9", "A10", "A11", "A12", "A13", "B8", "B9", "B10", "C8", "C9", "C10"].includes(code)) {
          nightCount++;
        } else {
          dayCount++;
        }
      });
      map[day] = { dayCount, nightCount, leaveCount };
    }
    return map;
  }, [rows, daysInMonth]);

  const visibleDaysHeader = useMemo(() => {
    if (viewMode === "주간") {
      const startDay = (selectedWeek - 1) * 7 + 1;
      const endDay = Math.min(selectedWeek * 7, daysInMonth);
      return daysHeader.filter((d) => d.day >= startDay && d.day <= endDay);
    }
    if (viewMode === "일간") {
      return daysHeader.filter((d) => d.day === 1);
    }
    return daysHeader;
  }, [daysHeader, viewMode, selectedWeek, daysInMonth]);

  const scheduleTableMinWidth = useMemo(() => {
    const nameCol = viewMode === "월간" ? 170 : 130;
    const totalCol = viewMode === "월간" ? 80 : 70;
    const dayCol = viewMode === "월간" ? 40 : 70;
    return nameCol + totalCol + visibleDaysHeader.length * dayCol;
  }, [viewMode, visibleDaysHeader.length]);

  const dayColumnMinClass = viewMode === "월간" ? "min-w-[40px]" : "min-w-[70px]";

  const departmentList = useMemo(() => {
    const set = new Set(rows.map((r) => r.group));
    return ["전체", ...Array.from(set)];
  }, [rows]);

  const filteredRows = useMemo(() => {
    let result = rows;
    if (selectedDeptFilter !== "전체") {
      result = result.filter((r) => r.group === selectedDeptFilter);
    }
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      result = result.filter((r) => r.name.toLowerCase().includes(q) || r.group.toLowerCase().includes(q));
    }
    return result;
  }, [rows, selectedDeptFilter, searchQuery]);

  const empWorkStatsMap = useMemo(() => {
    const map: Record<string, { totalHours: number; leaveDays: number; workDays: number }> = {};
    rows.forEach((r) => {
      let hours = 0;
      let leaves = 0;
      let works = 0;
      Object.values(r.shifts).forEach((code) => {
        if (!code) return;
        const info = getShiftInfo(code);
        hours += info.workHours;
        if (["AL", "ML", "SL", "PL"].includes(code)) leaves += 1;
        if (["MO", "AO"].includes(code)) leaves += 0.5;
        if (info.workHours > 0) works += 1;
      });
      map[r.id] = { totalHours: hours, leaveDays: leaves, workDays: works };
    });
    return map;
  }, [rows]);

  const handleCellClick = (empId: string, day: number, empName: string, code: string) => {
    if (readOnly) return;
    if (isStampMode) {
      updateCellValue(empId, day, activeStampCode);
    } else {
      setEditingCell({ empId, day, empName, currentCode: code });
    }
  };

  const updateCellValue = (empId: string, day: number, code: string) => {
    if (readOnly) return;
    setRows((prev) =>
      prev.map((r) => {
        if (r.id === empId) {
          const nextShifts = { ...r.shifts };
          if (!code.trim()) delete nextShifts[String(day)];
          else nextShifts[String(day)] = code.trim().toUpperCase();
          return { ...r, shifts: nextShifts };
        }
        return r;
      })
    );
  };

  const handleExportCSV = () => {
    let csv = `사원명,부서,월총근무시간,연차사용일수,` + visibleDaysHeader.map((d) => `${d.label}(${d.dayName})`).join(",") + "\n";
    filteredRows.forEach((r) => {
      const stat = empWorkStatsMap[r.id] || { totalHours: 0, leaveDays: 0 };
      const line = [
        `"${r.name}"`,
        `"${r.group}"`,
        `"${stat.totalHours}시간"`,
        `"${stat.leaveDays}일"`,
        ...visibleDaysHeader.map((d) => `"${r.shifts[String(d.day)] || ""}"`)
      ].join(",");
      csv += line + "\n";
    });
    const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
    const link = document.createElement("a");
    link.href = URL.createObjectURL(blob);
    link.download = `근무스케줄_${yearMonthKey}.csv`;
    link.click();
  };

  const toggleCustomStampCode = (code: string) => {
    if (customStamps.includes(code)) {
      if (customStamps.length <= 1) return;
      setCustomStamps((prev) => prev.filter((c) => c !== code));
    } else {
      if (customStamps.length >= 12) {
        alert("자주 쓰는 도장 코드는 최대 12개까지 선택할 수 있습니다.");
        return;
      }
      setCustomStamps((prev) => [...prev, code]);
    }
  };

  // 도장 코드 드래그 앤 드롭
  const handleDragStart = (e: React.DragEvent, index: number) => {
    setDraggedStampIndex(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = (index: number) => {
    if (draggedStampIndex === null || draggedStampIndex === index) return;
    const updated = [...customStamps];
    const [movedItem] = updated.splice(draggedStampIndex, 1);
    updated.splice(index, 0, movedItem);
    setCustomStamps(updated);
    setDraggedStampIndex(null);
  };

  // 🌟 요구사항 1: 사원 드래그 앤 드롭 명확한 시각적 타겟 및 가시화 핸들러
  const handleEmpDragStart = (e: React.DragEvent, index: number) => {
    setDraggedEmpIndex(index);
    e.dataTransfer.effectAllowed = "move";
  };

  const handleEmpDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (dragOverEmpIndex !== index) {
      setDragOverEmpIndex(index);
    }
  };

  const handleEmpDrop = (index: number) => {
    if (draggedEmpIndex === null || draggedEmpIndex === index) {
      setDraggedEmpIndex(null);
      setDragOverEmpIndex(null);
      return;
    }
    const updated = [...rows];
    const [movedEmp] = updated.splice(draggedEmpIndex, 1);
    updated.splice(index, 0, movedEmp);
    setRows(updated);
    setDraggedEmpIndex(null);
    setDragOverEmpIndex(null);
  };

  const handleEmpDragEnd = () => {
    setDraggedEmpIndex(null);
    setDragOverEmpIndex(null);
  };

  // 주차 이전/다음 양사이드 컨트롤
  const handlePrevWeek = () => {
    if (selectedWeek > 1) {
      setSelectedWeek((prev) => prev - 1);
    } else {
      if (currentMonth === 1) {
        setCurrentYear((prev) => prev - 1);
        setCurrentMonth(12);
      } else {
        setCurrentMonth((prev) => prev - 1);
      }
      setSelectedWeek(5);
    }
  };

  const handleNextWeek = () => {
    if (selectedWeek < 5) {
      setSelectedWeek((prev) => prev + 1);
    } else {
      if (currentMonth === 12) {
        setCurrentYear((prev) => prev + 1);
        setCurrentMonth(1);
      } else {
        setCurrentMonth((prev) => prev + 1);
      }
      setSelectedWeek(1);
    }
  };

  const weekStartDay = (selectedWeek - 1) * 7 + 1;
  const weekEndDay = Math.min(selectedWeek * 7, daysInMonth);

  return (
    <div className="w-full bg-white dark:bg-slate-950 p-2 sm:p-5 rounded-2xl font-sans border border-slate-200 dark:border-slate-800 shadow-xs space-y-3 sm:space-y-4">
      {loadingRows && rows.length === 0 && (
        <div className="text-center py-6 text-sm text-slate-500 font-medium">
          사용자관리와 연동된 사원 목록을 불러오는 중…
        </div>
      )}
      {/* 🌟 1. 상단 타이틀 & 글로벌 컨트롤 바 */}
      <div className="flex flex-col gap-3 bg-slate-50/70 dark:bg-slate-900 p-3 sm:p-4 rounded-xl border border-slate-200/80 dark:border-slate-800">
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center space-x-2.5 sm:space-x-3 min-w-0">
            <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-[#1B5E20] flex items-center justify-center text-white font-black text-sm sm:text-base shadow-2xs shrink-0">
              B
            </div>
            <div className="min-w-0">
              <h1 className="text-base sm:text-lg font-extrabold text-slate-900 dark:text-white tracking-tight flex flex-wrap items-center gap-1.5 sm:gap-2">
                <span>근무스케줄표</span>
                {readOnly && (
                  <span className="text-[10px] sm:text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 font-bold border border-slate-200 shrink-0">
                    조회 전용
                  </span>
                )}
              </h1>
              <p className="hidden sm:block text-xs text-slate-500 font-medium">
                사용자관리(profiles)와 연동 · 생산 · 품질 · 영업 · 경영 지원 통합 스케줄
              </p>
            </div>
          </div>

          {isMobile && (
            <button
              type="button"
              onClick={() => setShowMobileTools((v) => !v)}
              className={`shrink-0 text-[10px] font-bold px-2 py-1.5 rounded-lg border transition-all cursor-pointer flex items-center gap-1 ${
                showMobileTools
                  ? "bg-emerald-50 text-[#1B5E20] border-emerald-200"
                  : "bg-white text-slate-600 border-slate-200"
              }`}
            >
              <span>{showMobileTools ? "도구 접기" : "도구"}</span>
              <span className="text-[9px]">{showMobileTools ? "▲" : "▼"}</span>
            </button>
          )}
        </div>

        <div className="relative w-full sm:max-w-xs">
          <svg className="w-4 h-4 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
          </svg>
          <input
            type="text"
            placeholder="사원명 / 부서 검색..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-9 pr-4 py-2 text-xs bg-white dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-lg text-slate-900 dark:text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-[#2E7D32]/30 focus:border-[#2E7D32] font-medium"
          />
        </div>

        {(!isMobile || showMobileTools) && (
        <div className="flex items-center flex-wrap gap-1.5">
          {!readOnly && (
            <>
              <input
                ref={excelInputRef}
                type="file"
                accept=".xlsx,.xls"
                className="hidden"
                onChange={handleExcelFilePick}
              />
              <button
                onClick={() => excelInputRef.current?.click()}
                disabled={excelImporting}
                className="px-3 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 rounded-lg transition-colors border border-slate-200 disabled:opacity-50 cursor-pointer"
              >
                {excelImporting ? "엑셀 읽는 중…" : "엑셀 업로드"}
              </button>
              <button
                type="button"
                onClick={() => setIsDeleteDataOpen(true)}
                disabled={deletingData}
                className="px-3 py-1.5 text-xs font-bold text-rose-700 bg-white hover:bg-rose-50 rounded-lg transition-colors border border-rose-200 disabled:opacity-50 cursor-pointer"
              >
                {deletingData ? "삭제 중…" : "데이터 삭제"}
              </button>

              <button
                onClick={() => setIsAddModalOpen(true)}
                className="px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer"
              >
                + 사원 등록
              </button>

              <button
                onClick={handleGlobalAutoFill}
                className="px-3 py-1.5 text-xs font-bold text-slate-700 bg-white hover:bg-slate-100 rounded-lg transition-colors border border-slate-200 cursor-pointer"
              >
                자동 생성
              </button>
            </>
          )}

          <button
            onClick={() => window.print()}
            className="hidden sm:inline-flex px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer"
          >
            인쇄
          </button>

          <button
            onClick={handleExportCSV}
            className="px-3 py-1.5 text-xs font-bold text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-800 hover:bg-slate-100 rounded-lg transition-colors border border-slate-200 dark:border-slate-700 cursor-pointer"
          >
            엑셀 (CSV)
          </button>

          {!readOnly && (
            <button
              onClick={handleSave}
              disabled={saving}
              className="hidden sm:flex px-4 py-1.5 text-xs font-bold text-white bg-[#1B5E20] hover:bg-[#144718] rounded-lg shadow-2xs transition-colors disabled:opacity-50 items-center gap-1.5 cursor-pointer"
            >
              {saving ? "저장 중..." : "스케줄 저장"}
            </button>
          )}
        </div>
        )}

        {isMobile && !readOnly && (
          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full px-3 py-2 text-xs font-bold text-white bg-[#1B5E20] hover:bg-[#144718] rounded-lg shadow-2xs transition-colors disabled:opacity-50 cursor-pointer"
          >
            {saving ? "저장 중..." : "스케줄 저장"}
          </button>
        )}
      </div>

      {/* 🌟 2. 12개 도장 선택 코드 팔레트 */}
      {!readOnly && (!isMobile || showMobileTools) && (
      <div className="bg-slate-50/80 dark:bg-slate-900 text-slate-800 dark:text-slate-200 p-3 rounded-xl border border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsStampMode((prev) => !prev)}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors flex items-center gap-1.5 cursor-pointer border ${
              isStampMode
                ? "bg-[#1B5E20] text-white border-[#1B5E20]"
                : "bg-white text-slate-600 border-slate-200 hover:bg-slate-100"
            }`}
          >
            <span>{isStampMode ? "스탬프 도장 ON" : "스탬프 도장 OFF"}</span>
          </button>

          <button
            onClick={() => setIsStampConfigOpen(true)}
            className="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-600 rounded-lg text-xs font-bold border border-slate-200 flex items-center gap-1 cursor-pointer"
            title="12개 도장 코드 선택 및 순서 설정"
          >
            <span>코드 12개 설정</span>
          </button>
        </div>

        {/* 드래그 앤 드롭 배치 12개 도장 코드 팔레트 */}
        <div className="flex items-center gap-1.5 overflow-x-auto scrollbar-thin">
          <span className="text-[11px] text-slate-500 font-bold mr-1 flex items-center gap-1">
            <span>도장 12개</span>
            <span className="text-[10px] text-slate-400 font-normal">(드래그 순서변경)</span>
          </span>
          {customStamps.map((cd, index) => {
            const info = getShiftInfo(cd);
            const isSelected = activeStampCode === cd;
            return (
              <button
                key={cd}
                draggable
                onDragStart={(e) => handleDragStart(e, index)}
                onDragOver={handleDragOver}
                onDrop={() => handleDrop(index)}
                onClick={() => {
                  setActiveStampCode(cd);
                  setIsStampMode(true);
                }}
                className={`px-2.5 py-1 rounded-lg text-xs font-bold transition-all border cursor-grab active:cursor-grabbing ${
                  info.badgeClass
                } ${isSelected ? "ring-2 ring-[#2E7D32] scale-105 shadow-xs" : "opacity-85 hover:opacity-100"}`}
                title="마우스로 드래그하여 순서를 바꿀 수 있습니다."
              >
                {cd}
              </button>
            );
          })}
        </div>
      </div>
      )}

      {/* 🌟 3. 년월 및 주차 이동 컨트롤 바 */}
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-2 sm:gap-3">
          <div className="flex items-center space-x-1">
            <button
              onClick={() => {
                if (currentMonth === 1) { setCurrentYear((prev) => prev - 1); setCurrentMonth(12); }
                else setCurrentMonth((prev) => prev - 1);
              }}
              className="p-1.5 sm:p-2 bg-white dark:bg-slate-900 hover:bg-slate-100 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 transition-colors font-bold cursor-pointer"
              title="이전 달"
            >
              ◀
            </button>
            <h2 className="text-base sm:text-lg font-black text-slate-900 dark:text-white tracking-tight px-1">
              {currentYear}년 {currentMonth}월
            </h2>
            <button
              onClick={() => {
                if (currentMonth === 12) { setCurrentYear((prev) => prev + 1); setCurrentMonth(1); }
                else setCurrentMonth((prev) => prev + 1);
              }}
              className="p-1.5 sm:p-2 bg-white dark:bg-slate-900 hover:bg-slate-100 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 transition-colors font-bold cursor-pointer"
              title="다음 달"
            >
              ▶
            </button>
          </div>

          {viewMode === "주간" && (
            <div className="flex items-center bg-emerald-50/70 dark:bg-slate-800 px-3 py-1.5 rounded-lg border border-emerald-200 dark:border-slate-700 space-x-2">
              <button
                onClick={handlePrevWeek}
                className="w-6 h-6 rounded-md bg-white dark:bg-slate-900 flex items-center justify-center font-black text-[#1B5E20] dark:text-emerald-400 hover:bg-emerald-100 text-xs border border-emerald-200 cursor-pointer"
                title="이전 주차"
              >
                ◀
              </button>
              <div className="text-xs font-black text-[#1B5E20] dark:text-emerald-200 flex items-center gap-1">
                <span>{selectedWeek}주차</span>
                <span className="text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">({weekStartDay}일~{weekEndDay}일)</span>
              </div>
              <button
                onClick={handleNextWeek}
                className="w-6 h-6 rounded-md bg-white dark:bg-slate-900 flex items-center justify-center font-black text-[#1B5E20] dark:text-emerald-400 hover:bg-emerald-100 text-xs border border-emerald-200 cursor-pointer"
                title="다음 주차"
              >
                ▶
              </button>
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:items-center">
          {/* 부서 필터 칩 */}
          <div className="flex items-center bg-slate-100 dark:bg-slate-800/70 p-1 rounded-lg gap-1 text-xs font-bold overflow-x-auto border border-slate-200/70">
            {departmentList.map((dept) => (
              <button
                key={dept}
                onClick={() => setSelectedDeptFilter(dept)}
                className={`px-3 py-1 rounded-md transition-all cursor-pointer ${
                  selectedDeptFilter === dept
                    ? "bg-white dark:bg-slate-900 text-[#1B5E20] dark:text-emerald-400 shadow-2xs font-extrabold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                {dept}
              </button>
            ))}
          </div>

          {/* 뷰 전환 모드 */}
          <div className="bg-slate-100 dark:bg-slate-800/70 p-1 rounded-lg flex items-center gap-1 text-xs font-bold border border-slate-200/70">
            {(["주간", "월간", "일간"] as const).map((mode) => (
              <button
                key={mode}
                onClick={() => setViewMode(mode)}
                className={`px-3.5 py-1 rounded-md transition-all cursor-pointer ${
                  viewMode === mode
                    ? "bg-[#1B5E20] text-white shadow-2xs font-extrabold"
                    : "text-slate-600 dark:text-slate-400 hover:text-slate-900"
                }`}
              >
                {mode}
              </button>
            ))}
          </div>
        </div>
      </div>

      {saveMsg && (
        <div
          className={`px-4 py-2 text-xs font-bold rounded-xl text-center shadow-xs ${
            saveMsg.type === "success"
              ? "bg-emerald-500/10 text-emerald-700 border border-emerald-500/20"
              : "bg-red-500/10 text-red-600 border border-red-500/20"
          }`}
        >
          {saveMsg.text}
        </div>
      )}

      {/* 🌟 4. 근무 스케줄 그리드 (모바일·데스크톱 공통, 가로 스크롤) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 overflow-hidden">
        <p className="text-[10px] text-slate-500 dark:text-slate-400 font-medium px-3 pt-3 md:hidden">
          ← 표가 넓습니다. 좌우로 스크롤해 전체 일자를 확인하세요.
        </p>
        <div className="overflow-x-auto scrollbar-thin">
          <table
            className="w-max text-xs text-center border-collapse"
            style={{ minWidth: scheduleTableMinWidth }}
          >
            <thead>
              <tr className="bg-slate-50 dark:bg-slate-800/90 border-b border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300">
                <th
                  className={`sticky left-0 z-20 bg-slate-50 dark:bg-slate-800 px-3 py-3 border-r border-slate-200 dark:border-slate-700 text-left font-bold ${
                    viewMode === "월간" ? "w-[170px] min-w-[170px]" : "w-[130px] min-w-[130px]"
                  }`}
                >
                  <span className="flex items-center gap-1">
                    <span>사원명 / 부서</span>
                    <span className="text-[9px] text-slate-400 font-normal">⋮⋮ 드래그</span>
                  </span>
                </th>
                <th
                  className={`sticky z-20 bg-slate-50 dark:bg-slate-800 px-2 py-3 border-r border-slate-200 dark:border-slate-700 font-bold text-[#1B5E20] dark:text-emerald-400 ${
                    viewMode === "월간" ? "left-[170px] w-[80px] min-w-[80px]" : "left-[130px] w-[70px] min-w-[70px]"
                  }`}
                >
                  월총근무
                </th>
                {visibleDaysHeader.map((d) => (
                  <th
                    key={d.day}
                    className={`px-1 py-2 border-r border-slate-200 dark:border-slate-700 ${dayColumnMinClass} font-bold ${
                      d.isSun
                        ? "text-rose-700 bg-rose-50/70 dark:bg-red-950/30"
                        : d.isSat
                        ? "text-slate-700 bg-slate-100/80 dark:bg-slate-800/60"
                        : ""
                    }`}
                  >
                    <div className="text-[12px] font-black">{d.day}일</div>
                    <div className="text-[10px] font-semibold opacity-75">{d.dayName}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={visibleDaysHeader.length + 2} className="py-12 text-slate-400 font-medium">
                    등록된 사원 스케줄이 없습니다.
                  </td>
                </tr>
              ) : (
                filteredRows.map((emp, idx) => {
                  const avatar = getAvatarBadge(emp.name);
                  const stat = empWorkStatsMap[emp.id] || { totalHours: 0, leaveDays: 0, workDays: 0 };
                  const leftTotalHoursOffset = viewMode === "월간" ? "left-[170px]" : "left-[130px]";

                  const isBeingDragged = draggedEmpIndex === idx;
                  const isTargetOver = dragOverEmpIndex === idx && draggedEmpIndex !== idx;

                  return (
                    <tr
                      key={emp.id}
                      draggable={!readOnly}
                      onDragStart={(e) => !readOnly && handleEmpDragStart(e, idx)}
                      onDragOver={(e) => !readOnly && handleEmpDragOver(e, idx)}
                      onDrop={() => !readOnly && handleEmpDrop(idx)}
                      onDragEnd={handleEmpDragEnd}
                      className={`border-b border-slate-100 dark:border-slate-800 transition-all ${
                        isBeingDragged
                          ? "opacity-30 bg-emerald-50/60 dark:bg-emerald-950/40 scale-[0.98] border-dashed border-2 border-emerald-400"
                          : isTargetOver
                          ? "bg-emerald-50/90 dark:bg-emerald-950/60 ring-2 ring-[#2E7D32] border-t-2 border-t-[#1B5E20] shadow-md"
                          : idx % 2 === 1
                          ? "bg-slate-50/40 dark:bg-slate-900/50"
                          : ""
                      }`}
                    >
                      {/* 사원 이름 / 부서 셀 */}
                      <td
                        className={`sticky left-0 z-10 px-2 py-2 border-r border-slate-200 dark:border-slate-800 text-left font-semibold text-slate-800 dark:text-slate-200 shadow-[2px_0_4px_rgba(0,0,0,0.04)] group ${readOnly ? "cursor-default" : "cursor-grab active:cursor-grabbing"} ${
                          isTargetOver ? "bg-[#1B5E20] text-white font-bold" : "bg-white dark:bg-slate-900"
                        } ${viewMode === "월간" ? "w-[170px] min-w-[170px]" : "w-[130px] min-w-[130px]"}`}
                        title="마우스로 드래그하여 이동할 사원 위치에 놓으세요."
                      >
                        <div className="flex items-center justify-between">
                          <div className="flex items-center space-x-1.5 truncate">
                            <span className="text-slate-300 group-hover:text-[#1B5E20] text-[11px] cursor-grab font-bold">
                              ⋮⋮
                            </span>
                            <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold shrink-0 ${avatar.colorClass}`}>
                              {avatar.initial}
                            </div>
                            <div className="truncate">
                              <div className="font-bold text-slate-900 dark:text-white text-[12px] leading-tight truncate flex items-center gap-1">
                                <span>{emp.name}</span>
                                {isTargetOver && <span className="text-[10px] bg-white text-[#1B5E20] px-1 rounded font-bold">여기에 이동</span>}

                                {!readOnly && (
                                  <>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        setEditingEmpInfo(emp);
                                        setEditEmpName(emp.name);
                                        setEditEmpGroup(emp.group);
                                      }}
                                      className="text-slate-400 hover:text-[#1B5E20] opacity-60 group-hover:opacity-100 text-[10px] font-semibold cursor-pointer"
                                      title="사원 이름/부서 수정"
                                    >
                                      수정
                                    </button>
                                    <button
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        handleDeleteEmployee(emp.id, emp.name);
                                      }}
                                      className="text-slate-400 hover:text-rose-600 opacity-60 group-hover:opacity-100 text-[10px] font-semibold cursor-pointer"
                                      title="사원 삭제"
                                    >
                                      삭제
                                    </button>
                                  </>
                                )}
                              </div>
                              <div className="text-[10px] text-slate-400 font-medium truncate">{emp.group}</div>
                            </div>
                          </div>

                          <div className="opacity-0 group-hover:opacity-100 transition-opacity flex items-center gap-0.5 shrink-0">
                            <button
                              onClick={() => setPatternModalEmp(emp)}
                              className="text-[9px] px-1 py-0.5 bg-emerald-50 text-[#1B5E20] rounded border border-emerald-200 font-bold cursor-pointer"
                              title="패턴 템플릿"
                            >
                              패턴
                            </button>
                            <button
                              onClick={() => handleCopyRow(emp)}
                              className="text-[9px] px-1 py-0.5 bg-slate-100 text-slate-600 rounded border border-slate-200 cursor-pointer"
                              title="복사"
                            >
                              복사
                            </button>
                            {copiedScheduleRow && (
                              <button
                                onClick={() => handlePasteRow(emp.id, emp.name)}
                                className="text-[9px] px-1 py-0.5 bg-emerald-50 text-emerald-700 rounded border border-emerald-200 font-bold cursor-pointer"
                                title="붙여넣기"
                              >
                                붙여
                              </button>
                            )}
                          </div>
                        </div>
                      </td>

                      {/* 월 총근무시간 집계 열 */}
                      <td
                        className={`sticky ${leftTotalHoursOffset} z-10 bg-white dark:bg-slate-900 px-1 py-2 border-r border-slate-200 dark:border-slate-800 text-center font-bold text-slate-900 dark:text-white tabular-nums shadow-[2px_0_4px_rgba(0,0,0,0.04)] ${
                          viewMode === "월간" ? "w-[80px] min-w-[80px]" : "w-[70px] min-w-[70px]"
                        }`}
                      >
                        <div className="text-[11px] font-bold">{stat.totalHours}시간</div>
                        <div className="text-[9px] text-slate-400 font-normal">({stat.workDays}일)</div>
                      </td>

                      {/* 일자별 근무 코드 */}
                      {visibleDaysHeader.map((d) => {
                        const code = emp.shifts[String(d.day)] || "";
                        const info = getShiftInfo(code);

                        return (
                          <td
                            key={d.day}
                            onClick={() => handleCellClick(emp.id, d.day, emp.name, code)}
                            className={`p-1 border-r border-slate-100 dark:border-slate-800/80 cursor-pointer hover:ring-2 hover:ring-[#2E7D32]/50 transition-all select-none ${dayColumnMinClass} ${
                              d.isSun ? "bg-rose-50/40" : d.isSat ? "bg-slate-50/70" : ""
                            }`}
                          >
                            {code ? (
                              <div className={`w-full py-1.5 rounded-[6px] text-center font-bold text-[11px] transition-transform hover:scale-105 ${info.badgeClass}`}>
                                {code}
                              </div>
                            ) : (
                              <div className="w-full py-1 text-center text-[10px] text-slate-300 dark:text-slate-700">
                                -
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })
              )}
            </tbody>

            {/* 스케줄 작성자 전용 실시간 인원 카운트 */}
            <tfoot>
              <tr className="bg-[#F1F8F4] dark:bg-emerald-950/30 border-t-2 border-slate-200 dark:border-slate-700 font-bold text-[#1B5E20] dark:text-emerald-200">
                <td className="sticky left-0 z-20 bg-[#E8F5E9] dark:bg-emerald-950 px-3 py-1.5 text-left border-r border-slate-200 dark:border-slate-700 text-[11px]">
                  주간 (A1~A7)
                </td>
                <td className={`sticky ${viewMode === "월간" ? "left-[170px]" : "left-[130px]"} z-20 bg-[#E8F5E9] dark:bg-emerald-950 border-r border-slate-200 dark:border-slate-700`}></td>
                {visibleDaysHeader.map((d) => (
                  <td key={d.day} className={`px-1 py-1 border-r border-slate-200 dark:border-slate-700 tabular-nums text-[11px] ${dayColumnMinClass}`}>
                    {dailyDistributionMap[d.day]?.dayCount || 0}명
                  </td>
                ))}
              </tr>
              <tr className="bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 font-bold text-slate-700 dark:text-slate-200">
                <td className="sticky left-0 z-20 bg-slate-50 dark:bg-slate-800 px-3 py-1.5 text-left border-r border-slate-200 dark:border-slate-700 text-[11px]">
                  야간 (A8~)
                </td>
                <td className={`sticky ${viewMode === "월간" ? "left-[170px]" : "left-[130px]"} z-20 bg-slate-50 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700`}></td>
                {visibleDaysHeader.map((d) => (
                  <td key={d.day} className={`px-1 py-1 border-r border-slate-200 dark:border-slate-700 tabular-nums text-[11px] ${dayColumnMinClass}`}>
                    {dailyDistributionMap[d.day]?.nightCount || 0}명
                  </td>
                ))}
              </tr>
              <tr className="bg-slate-50 dark:bg-slate-800/80 border-t border-slate-200 dark:border-slate-800 font-bold text-slate-600 dark:text-slate-300">
                <td className="sticky left-0 z-20 bg-slate-100 dark:bg-slate-800 px-3 py-1.5 text-left border-r border-slate-200 dark:border-slate-700 text-[11px]">
                  휴무/연차/반차자
                </td>
                <td className={`sticky ${viewMode === "월간" ? "left-[170px]" : "left-[130px]"} z-20 bg-slate-100 dark:bg-slate-800 border-r border-slate-200 dark:border-slate-700`}></td>
                {visibleDaysHeader.map((d) => (
                  <td key={d.day} className={`px-1 py-1 border-r border-slate-200 dark:border-slate-700 tabular-nums text-[11px] ${dayColumnMinClass}`}>
                    {dailyDistributionMap[d.day]?.leaveCount || 0}명
                  </td>
                ))}
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* 시간표 설명 표 (기본 접힘) */}
      <div className="bg-white dark:bg-slate-900 rounded-xl border border-slate-200 dark:border-slate-800 p-3 sm:p-4 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-2 border-b border-slate-100 dark:border-slate-800 pb-3">
          <div className="min-w-0">
            <h3 className="text-xs sm:text-sm font-bold text-slate-900 dark:text-white leading-snug">
              이카운트 근무 코드 &amp; 시간 기준표
            </h3>
            <p className="text-[10px] sm:text-xs text-slate-400 mt-0.5">
              Shift Master Legend · 근무 시간 기준표
            </p>
            <span className="inline-block mt-1.5 text-[10px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 font-bold border border-amber-200">
              주황색 = 11시 이후 야간/석근조
            </span>
          </div>
          <button
            type="button"
            onClick={() => setShowMasterGrid((prev) => !prev)}
            className="shrink-0 self-start text-[10px] sm:text-xs font-bold text-[#1B5E20] dark:text-emerald-400 hover:underline cursor-pointer"
          >
            {showMasterGrid ? "표 접기" : "표 펼치기"}
          </button>
        </div>

        {showMasterGrid && (
          <>
            <p className="text-[10px] text-slate-500 font-medium md:hidden">
              ← 표가 넓습니다. 좌우로 스크롤해 전체 계열을 확인하세요.
            </p>
            <div className="overflow-x-auto scrollbar-thin -mx-1 px-1">
            <table className="min-w-[680px] w-max text-[11px] sm:text-xs text-center border border-slate-300 dark:border-slate-700 border-collapse text-slate-800 dark:text-slate-200">
              <thead>
                <tr className="bg-slate-100 dark:bg-slate-800 font-bold border-b border-slate-300 dark:border-slate-700">
                  <th colSpan={2} className="py-2 border-r border-slate-300 dark:border-slate-700">A계열 (9시간)</th>
                  <th colSpan={2} className="py-2 border-r border-slate-300 dark:border-slate-700">B계열 (10시간)</th>
                  <th colSpan={2} className="py-2 border-r border-slate-300 dark:border-slate-700">C계열 (11시간)</th>
                  <th colSpan={2} className="py-2 border-r border-slate-300 dark:border-slate-700">D계열 (12시간)</th>
                  <th colSpan={2} className="py-2 border-r border-slate-300 dark:border-slate-700">E계열 (13시간)</th>
                  <th colSpan={2} className="py-2 bg-slate-200 dark:bg-slate-700">휴무/근태 구분</th>
                </tr>
              </thead>
              <tbody>
                {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((i) => {
                  const itemA = MASTER_LEGEND_GRID.shiftA[i];
                  const itemB = MASTER_LEGEND_GRID.shiftB[i];
                  const itemC = MASTER_LEGEND_GRID.shiftC[i];
                  const itemD = MASTER_LEGEND_GRID.shiftD[i];
                  const itemE = MASTER_LEGEND_GRID.shiftE[i];
                  const itemLeave = MASTER_LEGEND_GRID.leaveCodes[i];

                  return (
                    <tr key={i} className="border-b border-slate-200 dark:border-slate-800 tabular-nums">
                      <td className={`px-1.5 sm:px-2 py-1.5 font-bold border-r border-slate-200 dark:border-slate-800 whitespace-nowrap ${itemA?.highlight ? "bg-amber-50 text-amber-800" : "bg-white dark:bg-slate-900"}`}>
                        {itemA?.code || ""}
                      </td>
                      <td className={`px-1.5 sm:px-2 py-1.5 border-r border-slate-300 dark:border-slate-700 whitespace-nowrap ${itemA?.highlight ? "bg-amber-50 text-amber-800" : "bg-white dark:bg-slate-900"}`}>
                        {itemA?.time || ""}
                      </td>

                      <td className={`px-1.5 sm:px-2 py-1.5 font-bold border-r border-slate-200 dark:border-slate-800 whitespace-nowrap ${itemB?.highlight ? "bg-amber-50 text-amber-800" : "bg-white dark:bg-slate-900"}`}>
                        {itemB?.code || ""}
                      </td>
                      <td className={`px-1.5 sm:px-2 py-1.5 border-r border-slate-300 dark:border-slate-700 whitespace-nowrap ${itemB?.highlight ? "bg-amber-50 text-amber-800" : "bg-white dark:bg-slate-900"}`}>
                        {itemB?.time || ""}
                      </td>

                      <td className={`px-1.5 sm:px-2 py-1.5 font-bold border-r border-slate-200 dark:border-slate-800 whitespace-nowrap ${itemC?.highlight ? "bg-amber-50 text-amber-800" : "bg-white dark:bg-slate-900"}`}>
                        {itemC?.code || ""}
                      </td>
                      <td className={`px-1.5 sm:px-2 py-1.5 border-r border-slate-300 dark:border-slate-700 whitespace-nowrap ${itemC?.highlight ? "bg-amber-50 text-amber-800" : "bg-white dark:bg-slate-900"}`}>
                        {itemC?.time || ""}
                      </td>

                      <td className={`px-1.5 sm:px-2 py-1.5 font-bold border-r border-slate-200 dark:border-slate-800 whitespace-nowrap ${itemD?.highlight ? "bg-amber-50 text-amber-800" : "bg-white dark:bg-slate-900"}`}>
                        {itemD?.code || ""}
                      </td>
                      <td className={`px-1.5 sm:px-2 py-1.5 border-r border-slate-300 dark:border-slate-700 whitespace-nowrap ${itemD?.highlight ? "bg-amber-50 text-amber-800" : "bg-white dark:bg-slate-900"}`}>
                        {itemD?.time || ""}
                      </td>

                      <td className={`px-1.5 sm:px-2 py-1.5 font-bold border-r border-slate-200 dark:border-slate-800 whitespace-nowrap ${itemE?.highlight ? "bg-amber-50 text-amber-800" : "bg-white dark:bg-slate-900"}`}>
                        {itemE?.code || ""}
                      </td>
                      <td className={`px-1.5 sm:px-2 py-1.5 border-r border-slate-300 dark:border-slate-700 whitespace-nowrap ${itemE?.highlight ? "bg-amber-50 text-amber-800" : "bg-white dark:bg-slate-900"}`}>
                        {itemE?.time || ""}
                      </td>

                      <td className="px-1.5 sm:px-2 py-1.5 font-bold border-r border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 whitespace-nowrap">
                        {itemLeave ? <span className={`px-2 py-0.5 rounded text-[11px] ${itemLeave.badge}`}>{itemLeave.code}</span> : ""}
                      </td>
                      <td className="px-1.5 sm:px-2 py-1.5 font-sans font-bold text-slate-800 dark:text-slate-200 bg-white dark:bg-slate-900 whitespace-nowrap">
                        {itemLeave?.name || ""}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
            </div>
          </>
        )}
      </div>

      {/* 12개 도장 코드 선택 커스텀 모달 */}
      {isStampConfigOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-extrabold text-slate-900 dark:text-white text-sm">
                  퀵 스탬프 팔레트 도장 코드 선택 (최대 12개)
                </h3>
                <p className="text-xs text-slate-400">자주 사용하는 12개 코드를 클릭해 팔레트에 등록하세요.</p>
              </div>
              <button onClick={() => setIsStampConfigOpen(false)} className="text-slate-400 font-bold">✕</button>
            </div>

            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1 scrollbar-thin text-xs">
              <div>
                <div className="text-[11px] font-bold text-slate-400 mb-1">휴무 및 근태 코드</div>
                <div className="flex flex-wrap gap-1.5">
                  {["BE", "ML", "AL", "MO", "AO", "SL", "PL", "BT", "OL", "RW", "?"].map((cd) => {
                    const isChecked = customStamps.includes(cd);
                    return (
                      <button
                        key={cd}
                        onClick={() => toggleCustomStampCode(cd)}
                        className={`px-3 py-1.5 rounded-xl font-bold border transition-all text-xs ${
                          isChecked
                            ? "bg-[#1B5E20] text-white border-[#1B5E20] ring-2 ring-emerald-200"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200"
                        }`}
                      >
                        {isChecked ? `✓ ${cd}` : cd}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-400 mb-1">A계열 표준 근무조</div>
                <div className="flex flex-wrap gap-1.5">
                  {["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "A11", "A12", "A13"].map((cd) => {
                    const isChecked = customStamps.includes(cd);
                    return (
                      <button
                        key={cd}
                        onClick={() => toggleCustomStampCode(cd)}
                        className={`px-3 py-1.5 rounded-xl font-bold border transition-all text-xs ${
                          isChecked
                            ? "bg-[#1B5E20] text-white border-[#1B5E20] ring-2 ring-emerald-200"
                            : "bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 border-slate-200"
                        }`}
                      >
                        {isChecked ? `✓ ${cd}` : cd}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-3 border-t border-slate-100 dark:border-slate-800 flex justify-end">
              <button
                onClick={() => setIsStampConfigOpen(false)}
                className="px-4 py-2 bg-[#1B5E20] hover:bg-[#144718] text-white font-bold rounded-xl text-xs cursor-pointer"
              >
                설정 완료
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 🌟 사원 정보 수정 및 🗑️ 사원 삭제 안내 모달 */}
      {editingEmpInfo && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleSaveEmployeeInfo} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <h3 className="font-bold text-slate-900 dark:text-white text-base">사원 정보 수정</h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">사원 성명</label>
                <input
                  type="text"
                  required
                  value={editEmpName}
                  onChange={(e) => setEditEmpName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">소속 부서 / 팀</label>
                <select
                  value={editEmpGroup}
                  onChange={(e) => setEditEmpGroup(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                >
                  {SCHEDULE_GROUP_OPTIONS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex justify-between items-center pt-2">
              <button
                type="button"
                onClick={() => {
                  setEditingEmpInfo(null);
                  handleDeleteEmployee(editingEmpInfo.id, editingEmpInfo.name);
                }}
                className="px-3 py-1.5 text-xs font-bold text-red-600 bg-red-50 hover:bg-red-100 rounded-xl border border-red-200 flex items-center gap-1"
              >
                사원 삭제
              </button>
              <div className="flex space-x-2">
                <button
                  type="button"
                  onClick={() => setEditingEmpInfo(null)}
                  className="px-3 py-1.5 text-xs font-bold text-slate-600 bg-slate-100 rounded-xl"
                >
                  취소
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 text-xs font-bold text-white bg-[#1B5E20] hover:bg-[#144718] rounded-xl cursor-pointer"
                >
                  수정 완료
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {/* 새 사원 등록 모달 */}
      {isAddModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <form onSubmit={handleCreateEmployee} className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-6 max-w-sm w-full shadow-2xl space-y-4">
            <h3 className="font-bold text-slate-900 dark:text-white text-base">+ 새 사원 등록</h3>
            <div className="space-y-3 text-xs">
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">사원 성명</label>
                <input
                  type="text"
                  required
                  placeholder="예: 홍길동"
                  value={newEmpName}
                  onChange={(e) => setNewEmpName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white"
                />
              </div>
              <div>
                <label className="font-bold text-slate-700 dark:text-slate-300 block mb-1">소속 부서 / 팀</label>
                <select
                  value={newEmpGroup}
                  onChange={(e) => setNewEmpGroup(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 dark:border-slate-700 rounded-xl bg-white dark:bg-slate-800 text-slate-900 dark:text-white font-bold"
                >
                  {SCHEDULE_GROUP_OPTIONS.map((g) => (
                    <option key={g} value={g}>{g}</option>
                  ))}
                </select>
              </div>
            </div>
            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 rounded-xl"
              >
                취소
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-bold text-white bg-[#1B5E20] hover:bg-[#144718] rounded-xl cursor-pointer"
              >
                등록하기
              </button>
            </div>
          </form>
        </div>
      )}

      {isDeleteDataOpen && (
        <div className="fixed inset-0 z-[60] bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex justify-between items-start border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                  근무표 데이터 삭제
                </h3>
                <p className="text-[11px] text-slate-500 font-medium mt-1">
                  사원 명단은 그대로 두고, 저장된 근무코드만 지웁니다.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsDeleteDataOpen(false)}
                disabled={deletingData}
                className="text-slate-400 font-bold px-1"
              >
                ✕
              </button>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-300 font-medium leading-relaxed">
              현재 화면은 <span className="font-extrabold text-slate-900 dark:text-white">{yearMonthKey}</span> 입니다.
              엑셀로 올린 내용까지 포함해 선택한 범위의 스케줄 데이터가 삭제됩니다.
            </p>
            <div className="flex flex-col gap-2">
              <button
                type="button"
                disabled={deletingData}
                onClick={() => void handleDeleteScheduleData("current")}
                className="w-full px-3 py-2.5 text-xs font-bold text-rose-800 bg-rose-50 hover:bg-rose-100 rounded-xl border border-rose-200 disabled:opacity-50"
              >
                {deletingData ? "삭제 중…" : `${yearMonthKey} 현재 월만 삭제`}
              </button>
              <button
                type="button"
                disabled={deletingData}
                onClick={() => void handleDeleteScheduleData("all")}
                className="w-full px-3 py-2.5 text-xs font-bold text-white bg-rose-600 hover:bg-rose-700 rounded-xl disabled:opacity-50"
              >
                {deletingData ? "삭제 중…" : "저장된 전체 월 삭제"}
              </button>
              <button
                type="button"
                disabled={deletingData}
                onClick={() => setIsDeleteDataOpen(false)}
                className="w-full px-3 py-2 text-xs font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-xl"
              >
                취소
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 엑셀 근무시간표 업로드 미리보기 */}
      {excelImport && (
        <div className="fixed inset-0 z-[60] bg-black/45 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 max-w-lg w-full shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex justify-between items-start border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                  엑셀 근무시간표 반영
                </h3>
                <p className="text-[11px] text-slate-500 font-medium mt-0.5 truncate max-w-[280px]">
                  {excelFileName}
                </p>
              </div>
              <button
                onClick={() => setExcelImport(null)}
                className="text-slate-400 font-bold px-1"
                type="button"
              >
                ✕
              </button>
            </div>

            <div className="bg-slate-50 dark:bg-slate-800/60 rounded-xl p-3 text-xs space-y-1.5 border border-slate-100 dark:border-slate-800">
              <div className="font-bold text-slate-700 dark:text-slate-200">
                인식된 월: {excelImport.months.map((m) => `${m.month}월(${m.employees.length}명)`).join(", ")}
              </div>
              {excelImport.skippedSheets.length > 0 && (
                <div className="text-slate-400">건너뛴 시트: {excelImport.skippedSheets.join(", ")}</div>
              )}
              {excelImport.warnings.slice(0, 4).map((w, i) => (
                <div key={i} className="text-amber-700">{w}</div>
              ))}
              {(() => {
                const cur = excelImport.months.find((m) => m.yearMonth === yearMonthKey);
                if (!cur) {
                  return (
                    <div className="text-amber-700 font-medium">
                      현재 화면 월({yearMonthKey})은 엑셀에 없습니다. 전체 월 저장을 권장합니다.
                    </div>
                  );
                }
                const preview = overlayExcelShiftsOnRows(rows, cur.employees, {
                  addUnmatchedAsNew: false,
                });
                return (
                  <div className="space-y-1 pt-1 border-t border-slate-200 dark:border-slate-700">
                    <div className="text-emerald-700 font-bold">
                      {yearMonthKey} 미리보기 · 매칭 {preview.matchedNames.length}명
                    </div>
                    {preview.unmatchedExcelNames.length > 0 && (
                      <div className="text-rose-600">
                        미매칭(엑셀): {preview.unmatchedExcelNames.join(", ")}
                      </div>
                    )}
                    {preview.rosterWithoutExcel.length > 0 && (
                      <div className="text-slate-500">
                        엑셀에 없음(기존 유지): {preview.rosterWithoutExcel.join(", ")}
                      </div>
                    )}
                  </div>
                );
              })()}
            </div>

            <div className="space-y-2 text-xs">
              <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="radio"
                  name="excelApplyMode"
                  checked={excelApplyMode === "all"}
                  onChange={() => setExcelApplyMode("all")}
                />
                엑셀 전체 월 저장 ({excelImport.months.length}개월)
              </label>
              <label className="flex items-center gap-2 font-bold text-slate-700 dark:text-slate-200 cursor-pointer">
                <input
                  type="radio"
                  name="excelApplyMode"
                  checked={excelApplyMode === "current"}
                  onChange={() => setExcelApplyMode("current")}
                />
                현재 월만 ({yearMonthKey})
              </label>
              <label className="flex items-center gap-2 font-medium text-slate-600 dark:text-slate-300 cursor-pointer pt-1">
                <input
                  type="checkbox"
                  checked={excelAddUnmatched}
                  onChange={(e) => setExcelAddUnmatched(e.target.checked)}
                />
                미매칭 사원을 스케줄에 신규 행으로 추가
              </label>
            </div>

            <div className="flex justify-end gap-2 pt-1">
              <button
                type="button"
                onClick={() => setExcelImport(null)}
                className="px-4 py-2 text-xs font-bold text-slate-600 bg-slate-100 rounded-xl"
              >
                취소
              </button>
              <button
                type="button"
                disabled={excelImporting}
                onClick={handleApplyExcelImport}
                className="px-4 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl disabled:opacity-50"
              >
                {excelImporting ? "저장 중…" : "반영 및 저장"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 패턴 적용 팝업 모달 */}
      {patternModalEmp && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 max-w-md w-full shadow-2xl space-y-4">
            <div className="flex justify-between items-center border-b border-slate-100 dark:border-slate-800 pb-3">
              <h3 className="font-extrabold text-slate-900 dark:text-white text-base">
                스케줄 패턴 템플릿: <span className="text-blue-600">{patternModalEmp.name}</span>
              </h3>
              <button onClick={() => setPatternModalEmp(null)} className="text-slate-400 font-bold">✕</button>
            </div>
            <div className="space-y-2 text-xs">
              <button
                onClick={() => applyPresetPattern(patternModalEmp.id, "day5")}
                className="w-full p-3 bg-slate-50 dark:bg-slate-800 hover:bg-blue-50 text-left font-bold text-slate-800 dark:text-slate-200 rounded-xl border border-slate-200 dark:border-slate-700 flex justify-between items-center"
              >
                <span>☀️ 평일 주간 (월~금 A4 09-18, 주말 BE)</span>
                <span className="text-blue-600 font-extrabold">적용 ➔</span>
              </button>
              <button
                onClick={() => applyPresetPattern(patternModalEmp.id, "night5")}
                className="w-full p-3 bg-slate-50 dark:bg-slate-800 hover:bg-indigo-50 text-left font-bold text-slate-800 dark:text-slate-200 rounded-xl border border-slate-200 dark:border-slate-700 flex justify-between items-center"
              >
                <span>🌙 평일 석근 (월~금 A8 13-22, 주말 BE)</span>
                <span className="text-indigo-600 font-extrabold">적용 ➔</span>
              </button>
              <button
                onClick={() => applyPresetPattern(patternModalEmp.id, "shift2")}
                className="w-full p-3 bg-slate-50 dark:bg-slate-800 hover:bg-purple-50 text-left font-bold text-slate-800 dark:text-slate-200 rounded-xl border border-slate-200 dark:border-slate-700 flex justify-between items-center"
              >
                <span>🔄 2교대 교대조 (1주 A1 조근, 2주 A8 석근)</span>
                <span className="text-purple-600 font-extrabold">적용 ➔</span>
              </button>
              <button
                onClick={() => applyPresetPattern(patternModalEmp.id, "day4_leave1")}
                className="w-full p-3 bg-slate-50 dark:bg-slate-800 hover:bg-emerald-50 text-left font-bold text-slate-800 dark:text-slate-200 rounded-xl border border-slate-200 dark:border-slate-700 flex justify-between items-center"
              >
                <span>🌴 주4일 근무 (월~목 A4, 금요일 AL 연차)</span>
                <span className="text-emerald-600 font-extrabold">적용 ➔</span>
              </button>
              <button
                onClick={() => applyPresetPattern(patternModalEmp.id, "clear")}
                className="w-full p-2.5 bg-red-50 text-red-600 font-bold text-center rounded-xl border border-red-200 hover:bg-red-100"
              >
                전체 스케줄 초기화
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 셀 편집 모달 */}
      {editingCell && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 rounded-2xl p-5 max-w-sm w-full shadow-2xl space-y-4 animate-in fade-in zoom-in duration-150">
            <div className="flex items-center justify-between border-b border-slate-100 dark:border-slate-800 pb-3">
              <div>
                <h3 className="font-bold text-slate-900 dark:text-white text-sm">
                  근무 코드 변경: <span className="text-blue-600 dark:text-blue-400">{editingCell.empName}</span>
                </h3>
                <p className="text-xs text-slate-400">
                  {currentMonth}월 {editingCell.day}일 근무 상태
                </p>
              </div>
              <button onClick={() => setEditingCell(null)} className="text-slate-400 hover:text-slate-600 font-bold">
                ✕
              </button>
            </div>

            <div className="space-y-3 max-h-[300px] overflow-y-auto pr-1 scrollbar-thin text-xs">
              <div>
                <div className="text-[11px] font-bold text-slate-400 mb-1.5">휴무 및 근태 코드</div>
                <div className="grid grid-cols-3 gap-1.5">
                  {["BE", "ML", "AL", "MO", "AO", "SL", "PL", "BT", "OL", "RW", "?"].map((cd) => {
                    const info = getShiftInfo(cd);
                    return (
                      <button
                        key={cd}
                        onClick={() => { updateCellValue(editingCell.empId, editingCell.day, cd); setEditingCell(null); }}
                        className={`p-2 rounded-xl text-center font-bold text-xs transition-all ${info.badgeClass}`}
                      >
                        <div>{cd}</div>
                        <div className="text-[9px] opacity-80 font-normal">{info.name}</div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <div className="text-[11px] font-bold text-slate-400 mb-1.5">A계열 표준 근무조 (A1-A13)</div>
                <div className="grid grid-cols-4 gap-1.5">
                  {["A1", "A2", "A3", "A4", "A5", "A6", "A7", "A8", "A9", "A10", "A11", "A12", "A13"].map((cd) => {
                    const info = getShiftInfo(cd);
                    return (
                      <button
                        key={cd}
                        onClick={() => { updateCellValue(editingCell.empId, editingCell.day, cd); setEditingCell(null); }}
                        className={`p-1.5 rounded-xl text-center text-xs font-bold transition-all ${info.badgeClass}`}
                      >
                        {cd}
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="pt-2 border-t border-slate-100 dark:border-slate-800 flex items-center gap-2">
              <button
                onClick={() => { updateCellValue(editingCell.empId, editingCell.day, ""); setEditingCell(null); }}
                className="w-full py-2 text-xs font-bold bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 rounded-xl transition-all"
              >
                셀 초기화
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
