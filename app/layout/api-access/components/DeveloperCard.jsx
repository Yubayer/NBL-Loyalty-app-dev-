import { CopyField } from "@app/layout/loox-setup/components/CopyField.jsx";
import { ENDPOINTS, permissionLabel } from "../_data.js";

/** What to send to the developer who will use the key. */
export function DeveloperCard({ baseUrl, environment, busy, onSend }) {
    const example = `curl "${baseUrl}/api/v1/catalogue" \\\n  -H "Authorization: Bearer nbl_${environment}_YOUR_KEY"`;
    return (
        <s-section heading="For the developer">
            <s-stack direction="block" gap="base">
                <s-paragraph>Send these two files with the key. The guide has working example code; the contract opens in Postman.</s-paragraph>
                <s-stack direction="inline" gap="small">
                    <s-button variant="secondary" icon="download" disabled={busy} onClick={() => onSend({ submitType: "download", file: "guide" })}>Developer guide</s-button>
                    <s-button variant="secondary" icon="download" disabled={busy} onClick={() => onSend({ submitType: "download", file: "contract" })}>API contract</s-button>
                </s-stack>
                <CopyField label="Base URL" value={baseUrl} />
                <CopyField label="Test call (needs the Catalogue permission)" value={example} multiline />
                <s-table>
                    <s-table-header-row>
                        <s-table-header>Endpoint</s-table-header>
                        <s-table-header>Returns</s-table-header>
                        <s-table-header>Permission</s-table-header>
                    </s-table-header-row>
                    <s-table-body>
                        {ENDPOINTS.map((e) => (
                            <s-table-row key={e.path}>
                                <s-table-cell>{e.method} {e.path}</s-table-cell>
                                <s-table-cell>{e.what}</s-table-cell>
                                <s-table-cell>{permissionLabel(e.scope)}</s-table-cell>
                            </s-table-row>
                        ))}
                    </s-table-body>
                </s-table>
            </s-stack>
        </s-section>
    );
}
