import { CopyField } from "@app/layout/loox-setup/components/CopyField.jsx";

/** The only time a key is ever shown. */
export function NewKeyCard({ newKey, onDone }) {
    if (!newKey) return null;
    return (
        <s-section heading={`New key for ${newKey.clientName}`}>
            <s-stack direction="block" gap="base">
                <s-banner tone="warning" heading="Copy this key now">
                    It is shown only once and can&apos;t be recovered. It gives access to customer data, so send it
                    privately and never put it in a shared channel, a website or a mobile app.
                </s-banner>
                <CopyField label="API key" value={newKey.key} />
                <s-stack direction="inline">
                    <s-button variant="secondary" onClick={onDone}>I have saved it</s-button>
                </s-stack>
            </s-stack>
        </s-section>
    );
}
