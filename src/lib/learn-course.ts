import courseJson from "../content/learn/course.json";
import referencesJson from "../content/learn/references.json";

export interface CourseBlock {
  type: "html" | "code";
  html?: string;
  lang?: string;
  code?: string;
}

export interface CourseQuizItem {
  q: string;
  options: string[];
  answer: string;
  why: string;
}

export interface CourseExercise {
  title: string;
  body: CourseBlock[];
  code?: string | null;
  expected?: string | null;
}

export interface CourseSource {
  title: string;
  url: string;
  why: string;
}

export interface CourseHeading {
  id: string;
  level: number;
  text: string;
}

export interface CourseLesson {
  num: number;
  route: string;
  slug: string;
  title: string;
  lede: string;
  minutes: string;
  prereq: string;
  exerciseLabel: string;
  part: number;
  goals: string[];
  body: CourseBlock[];
  headings: CourseHeading[];
  scenarios: string[];
  pitfalls: string[];
  quiz: CourseQuizItem[];
  exercise: CourseExercise | null;
  sources: CourseSource[];
}

export interface CoursePart {
  num: number;
  title: string;
  range: string;
  start: number;
  end: number;
}

export interface CourseReference {
  num: number;
  route: string;
  title: string;
  lede: string;
  body: CourseBlock[];
  headings: CourseHeading[];
}

interface CourseData {
  version: string;
  lessonCount: number;
  parts: CoursePart[];
  lessons: CourseLesson[];
}

const course = courseJson as unknown as CourseData;

export const courseVersion = course.version;
export const courseLessons = course.lessons;
export const courseParts = course.parts;
export const courseReferences = referencesJson.references as CourseReference[];

export const courseRoute = [
  { day: "Day 01", lessons: "1–3", output: "写函数、处理数字和切片，完成第一个 CLI 练习。" },
  { day: "Day 02", lessons: "4–6", output: "控制流、struct/enum/union、optional 与 error。" },
  {
    day: "Day 03",
    lessons: "7–9",
    output: "defer/errdefer、指针布局、allocator，写一个无泄漏小模块。",
  },
  { day: "Day 04", lessons: "10–12", output: "ArrayList/HashMap、build.zig、测试与调试。" },
  { day: "Day 05", lessons: "13–15", output: "comptime、反射、模块和包边界。" },
  { day: "Day 06", lessons: "16–18", output: "文件/参数/IO、线程与锁、C 互操作。" },
  { day: "Day 07", lessons: "19–21", output: "WASM、性能习惯、标准库阅读方法。" },
  { day: "Day 08", lessons: "22–24", output: "泛型函数、类型转换、位操作与 packed struct。" },
  { day: "Day 09", lessons: "25–26", output: "mem/fmt/排序/哈希/随机、JSON 与所有权。" },
  { day: "Day 10", lessons: "27–28", output: "TCP/HTTP、异步与取消。" },
  { day: "Day 11", lessons: "29–31", output: "时区、日志与错误、调试和发布模式。" },
  { day: "Day 12", lessons: "32–33", output: "库 API 设计、反模式审查、完整自测。" },
];

export const coursePath = (route?: string) =>
  `/zh-CN/learn/course/${route === undefined ? "" : `${route}/`}`;

export const courseReferencePath = (route?: string) =>
  `/zh-CN/learn/reference/${route === undefined ? "" : `${route}/`}`;

export function lessonsForPart(part: CoursePart) {
  return courseLessons.filter((lesson) => lesson.num >= part.start && lesson.num <= part.end);
}

export function courseNeighbors(lesson: CourseLesson) {
  const index = courseLessons.findIndex((item) => item.num === lesson.num);
  return {
    previous: index > 0 ? courseLessons[index - 1] : undefined,
    next: index >= 0 && index < courseLessons.length - 1 ? courseLessons[index + 1] : undefined,
  };
}
