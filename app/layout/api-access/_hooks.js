import { useEffect, useRef, useState } from "react";
import { useFetcher } from "react-router";
import { useAppBridge } from "@shopify/app-bridge-react";

/** Saves the text as a file on the admin's computer. */
function downloadText({ filename, text }) {
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = filename;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * All writes on the page go through one fetcher: a toast for each result, and
 * the new key kept on screen until the admin says it is saved.
 */
export function useApiAccess() {
    const fetcher = useFetcher();
    const shopify = useAppBridge();
    const [newKey, setNewKey] = useState(null);
    const [confirm, setConfirm] = useState(null);
    const confirmRef = useRef(null);
    const [lastSuccess, setLastSuccess] = useState(null);

    useEffect(() => {
        const result = fetcher.data;
        if (!result) return;
        if (result.file) { downloadText(result.file); return; }
        shopify.toast.show(result.message, { isError: result.status === "error" });
        if (result.status !== "success") return;
        if (result.newKey) setNewKey(result.newKey);
        setLastSuccess(result);
    }, [fetcher.data, shopify]);

    const send = (fields) => {
        const form = new FormData();
        for (const [name, value] of Object.entries(fields)) for (const v of [value].flat()) form.append(name, String(v));
        fetcher.submit(form, { method: "post" });
    };

    return {
        busy: fetcher.state !== "idle",
        send,
        newKey,
        dismissKey: () => setNewKey(null),
        lastSuccess,
        confirm,
        confirmRef,
        ask: (request) => { setConfirm(request); requestAnimationFrame(() => confirmRef.current?.showOverlay()); },
        answer: (yes) => {
            confirmRef.current?.hideOverlay();
            if (yes && confirm) send(confirm.fields);
        },
    };
}
