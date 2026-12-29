import { useEffect, useState } from "react";

/** Staff and demo accounts that never appear on the API leaderboard. */
export function ExclusionsCard({ excluded, busy, onSend, lastSuccess }) {
    const [customer, setCustomer] = useState("");

    useEffect(() => {
        if (lastSuccess?.submitType === "excludeCustomer") setCustomer("");
    }, [lastSuccess]);

    return (
        <s-section heading="Leaderboard exclusions">
            <s-stack direction="block" gap="base">
                <s-paragraph>Leave staff and demo accounts out of the leaderboard that your apps receive. Their points don&apos;t change.</s-paragraph>
                {excluded.map((c) => (
                    <s-stack key={c.gid} direction="inline" gap="base" alignItems="center">
                        <s-text>{c.name} ({c.email ?? c.gid.split("/").pop()})</s-text>
                        <s-button variant="tertiary" disabled={busy} onClick={() => onSend({ submitType: "includeCustomer", gid: c.gid })}>Put back</s-button>
                    </s-stack>
                ))}
                <s-text-field
                    label="Customer email or Shopify customer ID"
                    value={customer}
                    disabled={busy}
                    onInput={(e) => setCustomer(e.target.value)}
                />
                <s-stack direction="inline">
                    <s-button variant="secondary" disabled={busy || !customer.trim()} onClick={() => onSend({ submitType: "excludeCustomer", customer })}>Leave out</s-button>
                </s-stack>
            </s-stack>
        </s-section>
    );
}
