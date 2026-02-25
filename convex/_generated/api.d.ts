/* eslint-disable */
/**
 * Generated `api` utility.
 *
 * THIS CODE IS AUTOMATICALLY GENERATED.
 *
 * To regenerate, run `npx convex dev`.
 * @module
 */

import type * as announcements from "../announcements.js";
import type * as attendance from "../attendance.js";
import type * as classes from "../classes.js";
import type * as evaluations from "../evaluations.js";
import type * as notifications from "../notifications.js";
import type * as reminderLogs from "../reminderLogs.js";
import type * as students from "../students.js";
import type * as subjects from "../subjects.js";
import type * as submissions from "../submissions.js";
import type * as teachers from "../teachers.js";
import type * as timetable from "../timetable.js";
import type * as users from "../users.js";
import type * as whatsappLogs from "../whatsappLogs.js";

import type {
  ApiFromModules,
  FilterApi,
  FunctionReference,
} from "convex/server";

declare const fullApi: ApiFromModules<{
  announcements: typeof announcements;
  attendance: typeof attendance;
  classes: typeof classes;
  evaluations: typeof evaluations;
  notifications: typeof notifications;
  reminderLogs: typeof reminderLogs;
  students: typeof students;
  subjects: typeof subjects;
  submissions: typeof submissions;
  teachers: typeof teachers;
  timetable: typeof timetable;
  users: typeof users;
  whatsappLogs: typeof whatsappLogs;
}>;

/**
 * A utility for referencing Convex functions in your app's public API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = api.myModule.myFunction;
 * ```
 */
export declare const api: FilterApi<
  typeof fullApi,
  FunctionReference<any, "public">
>;

/**
 * A utility for referencing Convex functions in your app's internal API.
 *
 * Usage:
 * ```js
 * const myFunctionReference = internal.myModule.myFunction;
 * ```
 */
export declare const internal: FilterApi<
  typeof fullApi,
  FunctionReference<any, "internal">
>;

export declare const components: {};
