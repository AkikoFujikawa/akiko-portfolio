"use client";

import {
  startTransition,
  useActionState,
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  initialAdminActionResult,
  type AdminActionResult,
} from "@/lib/admin-action-result";

type AdminFormProps = {
  action: (
    previousResult: AdminActionResult,
    formData: FormData,
  ) => Promise<AdminActionResult>;
  submitLabel: string;
  children?: ReactNode;
  className?: string;
  // 新しく追加するフォームなど、成功したら入力欄を空に戻したいとき
  resetOnSuccess?: boolean;
  // 削除など、送る前に確認したいときの文
  confirmMessage?: string;
  // 画像が大きすぎるときなど、送らせたくないとき
  submitDisabled?: boolean;
  variant?: "primary" | "danger";
};

const buttonClassNames = {
  primary:
    "w-fit rounded-full bg-slate-800 px-7 py-3 font-medium text-white transition hover:bg-slate-600 disabled:cursor-not-allowed disabled:bg-slate-400",
  danger:
    "w-fit rounded-full border border-red-300 bg-white px-7 py-3 font-medium text-red-700 transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-60",
};

// 管理画面のフォームに共通する部品。
// ・保存の結果（成功・失敗）を、ボタンの横に表示する
// ・失敗しても、入力した内容を消さない
// ・書き換えて保存していないときは「未保存の変更があります」と表示する
// ・未保存のままページを離れようとしたら、ブラウザの確認を出す
export default function AdminForm({
  action,
  submitLabel,
  children,
  className = "grid gap-5",
  resetOnSuccess = false,
  confirmMessage,
  submitDisabled = false,
  variant = "primary",
}: AdminFormProps) {
  const formRef = useRef<HTMLFormElement>(null);
  const [isDirty, setIsDirty] = useState(false);

  // 書き換えた回数。保存中にさらに書き換えた場合に「保存済み」と誤って表示しないため
  const editCountRef = useRef(0);

  const [result, formAction, isPending] = useActionState(
    async (previousResult: AdminActionResult, formData: FormData) => {
      const editCountAtSubmit = editCountRef.current;
      const nextResult = await action(previousResult, formData);

      if (
        nextResult.status === "success" &&
        editCountRef.current === editCountAtSubmit
      ) {
        setIsDirty(false);

        if (resetOnSuccess) {
          formRef.current?.reset();
        }
      }

      return nextResult;
    },
    initialAdminActionResult,
  );

  // 未保存のままページを離れようとしたら、ブラウザの確認を出す
  useEffect(() => {
    if (!isDirty) {
      return;
    }

    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
      // 古いブラウザ向け。値を入れると確認が出る
      event.returnValue = "";
    }

    window.addEventListener("beforeunload", handleBeforeUnload);

    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
    };
  }, [isDirty]);

  // <form action={...}> に渡すと、React 19 は送信後に入力欄を元に戻す。
  // 失敗したときに書いた内容が消えないよう、送信は自分で行う。
  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    if (confirmMessage && !window.confirm(confirmMessage)) {
      return;
    }

    const formData = new FormData(event.currentTarget);

    startTransition(() => {
      formAction(formData);
    });
  }

  function handleChange() {
    editCountRef.current += 1;
    setIsDirty(true);
  }

  return (
    <form
      ref={formRef}
      onSubmit={handleSubmit}
      onChange={handleChange}
      className={className}
    >
      {children}

      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <button
          type="submit"
          disabled={isPending || submitDisabled}
          className={buttonClassNames[variant]}
        >
          {isPending ? "処理中..." : submitLabel}
        </button>

        <FormStatus result={result} isDirty={isDirty} isPending={isPending} />
      </div>
    </form>
  );
}

type FormStatusProps = {
  result: AdminActionResult;
  isDirty: boolean;
  isPending: boolean;
};

function FormStatus({ result, isDirty, isPending }: FormStatusProps) {
  if (isPending) {
    return null;
  }

  // 失敗は、次に送るまで表示しておく（直すべき内容が分かるように）
  if (result.status === "error") {
    return (
      <p role="alert" className="text-sm font-medium text-red-600">
        ✕ {result.message}
      </p>
    );
  }

  if (isDirty) {
    return (
      <p role="status" className="text-sm font-medium text-amber-700">
        ● 未保存の変更があります
      </p>
    );
  }

  if (result.status === "success") {
    return (
      <p role="status" className="text-sm font-medium text-emerald-700">
        ✓ {result.message}
      </p>
    );
  }

  return null;
}
