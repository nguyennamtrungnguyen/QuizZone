import { db } from "../services/firebase";
import {
  doc,
  setDoc,
  deleteDoc,
} from "firebase/firestore";

const STORAGE_KEYS = {
  SUBJECTS: "quiz_subjects",
  QUESTIONS_PREFIX: "quiz_questions_",
};

// ========== KHỞI TẠO: ĐỌC FILE JSON TĨNH ĐÈ LẠI LOCALSTORAGE MỖI LẦN CHẠY ==========

let bootSyncPromise = null;

export function syncStaticFilesToLocalStorage() {
  bootSyncPromise = (async () => {
    try {
      const res = await fetch("/data/subjects.json", { cache: "no-store" });
      if (!res.ok) {
        throw new Error(`Không thể đọc /data/subjects.json (${res.status})`);
      }

      const subjects = await res.json();

      // Xóa các key câu hỏi cũ trong localStorage để tránh sót môn rác từ phiên trước
      const keysToRemove = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith(STORAGE_KEYS.QUESTIONS_PREFIX)) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach((key) => localStorage.removeItem(key));

      // Ghi đè danh sách môn học từ subjects.json vào localStorage
      localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(subjects));

      // Nạp song song tất cả file câu hỏi JSON và ghi đè vào localStorage
      await Promise.all(
        subjects.map(async (sub) => {
          const questionFile = sub.questionFile || `/data/subjects/${sub.id}.json`;
          try {
            const qRes = await fetch(questionFile, { cache: "no-store" });
            if (qRes.ok) {
              const qData = await qRes.json();
              localStorage.setItem(
                STORAGE_KEYS.QUESTIONS_PREFIX + sub.id,
                JSON.stringify(qData),
              );
            } else {
              localStorage.setItem(
                STORAGE_KEYS.QUESTIONS_PREFIX + sub.id,
                JSON.stringify([]),
              );
            }
          } catch (err) {
            console.warn(`Không thể nạp file câu hỏi cho môn ${sub.id}:`, err);
            localStorage.setItem(
              STORAGE_KEYS.QUESTIONS_PREFIX + sub.id,
              JSON.stringify([]),
            );
          }
        }),
      );
    } catch (err) {
      console.error("Lỗi khi đồng bộ dữ liệu từ file JSON tĩnh:", err);
    }
  })();

  return bootSyncPromise;
}

function ensureStaticSynced() {
  if (!bootSyncPromise) {
    return syncStaticFilesToLocalStorage();
  }
  return bootSyncPromise;
}

// Tự động chạy ngay khi ứng dụng khởi động
if (typeof window !== "undefined") {
  syncStaticFilesToLocalStorage();
}

// ========== SUBJECTS ==========

export async function getSubjects() {
  await ensureStaticSynced();

  const stored = localStorage.getItem(STORAGE_KEYS.SUBJECTS);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      // Fall through
    }
  }

  try {
    const res = await fetch("/data/subjects.json", { cache: "no-store" });
    const data = await res.json();
    localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(data));
    return data;
  } catch (err) {
    console.error("Failed to load subjects:", err);
    return [];
  }
}

export function getSubjectsSync() {
  const stored = localStorage.getItem(STORAGE_KEYS.SUBJECTS);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return [];
    }
  }
  return [];
}

export async function saveSubjects(subjects) {
  localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(subjects));
}

export async function addSubject(subject) {
  const subjects = await getSubjects();
  subjects.push(subject);
  localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(subjects));
  localStorage.setItem(STORAGE_KEYS.QUESTIONS_PREFIX + subject.id, JSON.stringify([]));

  if (db) {
    try {
      await setDoc(doc(db, "subjects", subject.id), subject);
      await setDoc(doc(db, "quiz_data", subject.id), { questions: [] });
    } catch (err) {
      console.error("Lỗi khi thêm môn học lên Firebase:", err);
    }
  }
  return subjects;
}

export async function updateSubject(id, updatedSubject) {
  const subjects = await getSubjects();
  const index = subjects.findIndex((s) => s.id === id);
  if (index !== -1) {
    subjects[index] = { ...subjects[index], ...updatedSubject };
    localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(subjects));
  }

  if (db) {
    try {
      await setDoc(doc(db, "subjects", id), updatedSubject, { merge: true });
    } catch (err) {
      console.error("Lỗi khi cập nhật môn học trên Firebase:", err);
    }
  }
  return subjects;
}

export async function deleteSubject(id) {
  let subjects = await getSubjects();
  subjects = subjects.filter((s) => s.id !== id);
  localStorage.setItem(STORAGE_KEYS.SUBJECTS, JSON.stringify(subjects));
  localStorage.removeItem(STORAGE_KEYS.QUESTIONS_PREFIX + id);

  if (db) {
    try {
      await deleteDoc(doc(db, "subjects", id));
      await deleteDoc(doc(db, "quiz_data", id));
    } catch (err) {
      console.error("Lỗi khi xóa môn học trên Firebase:", err);
    }
  }
  return subjects;
}

// ========== QUESTIONS ==========

export async function getQuestions(subjectId) {
  await ensureStaticSynced();

  const storageKey = STORAGE_KEYS.QUESTIONS_PREFIX + subjectId;
  const stored = localStorage.getItem(storageKey);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      // Fall through
    }
  }

  const subjects = await getSubjects();
  const subject = subjects.find((s) => s.id === subjectId);
  const questionFile =
    subject?.questionFile || `/data/subjects/${subjectId}.json`;

  try {
    const res = await fetch(questionFile, { cache: "no-store" });
    if (res.ok) {
      const data = await res.json();
      localStorage.setItem(storageKey, JSON.stringify(data));
      return data;
    }
  } catch {
    console.warn(`Chưa có file câu hỏi tĩnh cho ${subjectId}`);
  }

  return [];
}

export function getQuestionsSync(subjectId) {
  const storageKey = STORAGE_KEYS.QUESTIONS_PREFIX + subjectId;
  const stored = localStorage.getItem(storageKey);
  if (stored) {
    try {
      return JSON.parse(stored);
    } catch {
      return [];
    }
  }
  return [];
}

export async function saveQuestions(subjectId, questions) {
  const storageKey = STORAGE_KEYS.QUESTIONS_PREFIX + subjectId;
  localStorage.setItem(storageKey, JSON.stringify(questions));

  if (db) {
    try {
      await setDoc(doc(db, "quiz_data", subjectId), { questions });
    } catch (err) {
      console.error(`Lỗi khi lưu câu hỏi lên Firebase:`, err);
    }
  }
}

export async function addQuestion(subjectId, question) {
  const questions = await getQuestions(subjectId);
  if (!question.id) {
    const maxId = questions.reduce(
      (max, q) => Math.max(max, typeof q.id === "number" ? q.id : 0),
      0,
    );
    question.id = maxId + 1;
  }
  questions.push(question);
  await saveQuestions(subjectId, questions);
  return questions;
}

export async function updateQuestion(subjectId, questionId, updatedQuestion) {
  const questions = await getQuestions(subjectId);
  const index = questions.findIndex((q) => q.id === questionId);
  if (index !== -1) {
    questions[index] = { ...questions[index], ...updatedQuestion };
    await saveQuestions(subjectId, questions);
  }
  return questions;
}

export async function deleteQuestion(subjectId, questionId) {
  let questions = await getQuestions(subjectId);
  questions = questions.filter((q) => q.id !== questionId);
  await saveQuestions(subjectId, questions);
  return questions;
}

export async function importQuestions(subjectId, newQuestions) {
  await saveQuestions(subjectId, newQuestions);
  return newQuestions;
}

export async function exportQuestions(subjectId) {
  const questions = await getQuestions(subjectId);
  const blob = new Blob([JSON.stringify(questions, null, 2)], {
    type: "application/json",
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${subjectId}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

// ========== STATS ==========

export async function getQuestionCount(subjectId) {
  const questions = await getQuestions(subjectId);
  return questions.length;
}
