/**
 * 政大課號的形狀,與後端 tools/course_code.py 同一套規則:
 * - 9 碼科目代號:全校課程查詢與選課系統上看到的代號,可含大寫字母(ZU1850001、044M01001)
 * - 13 碼課號:4 碼學年學期(數字)+ 9 碼科目代號
 *
 * 只看形狀,不查資料庫;合乎形狀但不存在的課號由後端回「找不到」。
 */
const COURSE_CODE = /^(\d{4})?[0-9A-Z]{9}$/;

/** 去掉所有空白並轉大寫。使用者貼上的課號常夾空白,資料庫裡一律是大寫(同後端 clean())。 */
export function cleanCourseCode(raw: string): string {
  return raw.replace(/\s+/g, "").toUpperCase();
}

/** 9 碼科目代號或 13 碼課號。不做清理:使用者輸入要先 cleanCourseCode()。 */
export function isCourseCode(value: string): boolean {
  return COURSE_CODE.test(value);
}
