import { useEffect, useState } from "react";
import { PERMISSIONS } from "../_data.js";

/** Name + permissions → a new app and its first key. */
export function CreateClientCard({ busy, onCreate, lastSuccess }) {
    const [name, setName] = useState("");
    const [scopes, setScopes] = useState([]);

    useEffect(() => {
        if (lastSuccess?.submitType !== "createClient") return;
        setName("");
        setScopes([]);
    }, [lastSuccess]);

    const toggle = (scope) => setScopes((now) => (now.includes(scope) ? now.filter((s) => s !== scope) : [...now, scope]));

    return (
        <s-section heading="Give an app access">
            <s-stack direction="block" gap="base">
                <s-text-field
                    label="App name"
                    placeholder="e.g. Member app"
                    details="One entry for each app, so you can turn one off without affecting the others."
                    maxLength={80}
                    value={name}
                    disabled={busy}
                    onInput={(e) => setName(e.target.value)}
                />
                <s-stack direction="block" gap="small">
                    <s-text type="strong">What can it read?</s-text>
                    {PERMISSIONS.map((p) => (
                        <s-checkbox
                            key={p.scope}
                            label={p.label}
                            details={p.details}
                            checked={scopes.includes(p.scope)}
                            disabled={busy}
                            onChange={() => toggle(p.scope)}
                        />
                    ))}
                </s-stack>
                <s-stack direction="inline">
                    <s-button
                        variant="primary"
                        loading={busy}
                        disabled={busy || !name.trim() || !scopes.length}
                        onClick={() => onCreate({ submitType: "createClient", name, scopes })}
                    >
                        Create app and key
                    </s-button>
                </s-stack>
            </s-stack>
        </s-section>
    );
}
