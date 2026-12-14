export type SessionMode = 'PHYSICAL' | 'ONLINE' | 'HYBRID';
export type SessionStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED' | 'RESCHEDULED';
export type RoomType = 'CLASSROOM' | 'COMPUTER_LAB' | 'SCIENCE_LAB' | 'WORKSHOP' | 'LIBRARY' | 'HALL' | 'OTHER';
export type Weekday = 'MONDAY' | 'TUESDAY' | 'WEDNESDAY' | 'THURSDAY' | 'FRIDAY' | 'SATURDAY' | 'SUNDAY';

export interface RoomRecord { id: string; code: string; name: string; type: RoomType; capacity: number; campusId: string; building: string | null; active: boolean; }
export interface LecturerAllocation { id: string; classGroupId: string; lecturerId: string; role: 'LEAD' | 'ASSISTANT' | 'SUBSTITUTE'; effectiveFrom: string; effectiveTo: string | null; }
export interface TimetableSession { id: string; classGroupId: string; academicPeriodId: string; title: string; sessionDate: string; startTime: string; endTime: string; timezone: string; mode: SessionMode; roomId: string | null; onlineMeetingUrl: string | null; status: SessionStatus; createdBy: string; }
export interface SessionLecturer { sessionId: string; lecturerId: string; role: 'LEAD' | 'ASSISTANT' | 'SUBSTITUTE'; }
export interface SessionChange { id: string; sessionId: string; previousDate: string; previousStartTime: string; previousEndTime: string; newDate: string; newStartTime: string; newEndTime: string; reason: string; changedBy: string; changedAt: string; }
export interface SessionInput { classGroupId: string; academicPeriodId: string; title: string; sessionDate: string; startTime: string; endTime: string; timezone: string; mode: 'PHYSICAL' | 'ONLINE' | 'HYBRID'; roomId: string | null; onlineMeetingUrl: string | null; }
