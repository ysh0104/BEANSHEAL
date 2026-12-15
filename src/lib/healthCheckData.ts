export interface HealthCheckItem {
  id?: string;
  no: number;
  name: string;             // 성명
  checkup_date: string;     // 검진일
  judgment_date: string;    // 판정일
  result_status: string;    // 정상여부 (예: 정상)
  next_date: string;        // 차후판정일 (만료 예정일)
  remark?: string;          // 비고
  created_at?: string;
}

export const DEFAULT_HEALTH_CHECK_ITEMS: HealthCheckItem[] = [];
