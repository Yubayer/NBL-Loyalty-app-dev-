/**
 * @file api-access/route.jsx
 * @description API Access — which of the business's other apps may read loyalty
 * data through /api/v1, and their keys.
 *
 *   _data.server.js -> loader data and every write
 *   _data.js        -> permission and endpoint descriptions (client-safe)
 *   _hooks.js       -> submit, toast, new-key display, confirmation
 *   components/     -> one card each
 *
 * A key is returned once, in the action response that created it. The loader
 * never returns a key or its hash.
 */

import { useLoaderData } from "react-router";
import { authenticate } from "shopify-server";

import guideText from "../../../docs/api/v1/GUIDE.md?raw";
import contractText from "../../../docs/api/v1/openapi.yaml?raw";
import { MAX_ACTIVE_KEYS } from "@controller/api/apiKeys.js";
import { GuideButton } from "@app/layout/guide/components/GuideButton.jsx";
import { handleApiAccess, loadApiAccess } from "./_data.server.js";
import { useApiAccess } from "./_hooks.js";
import { ClientsCard } from "./components/ClientsCard.jsx";
import { ConfirmModal } from "./components/ConfirmModal.jsx";
import { CreateClientCard } from "./components/CreateClientCard.jsx";
import { DeveloperCard } from "./components/DeveloperCard.jsx";
import { ExclusionsCard } from "./components/ExclusionsCard.jsx";
import { NewKeyCard } from "./components/NewKeyCard.jsx";

export const loader = async ({ request }) => {
    const { session } = await authenticate.admin(request);
    return { ...(await loadApiAccess(session)), maxKeys: MAX_ACTIVE_KEYS };
};

export const action = async ({ request }) => {
    const { session } = await authenticate.admin(request);
    const form = await request.formData();
    if (form.get("submitType") === "download") {
        return form.get("file") === "contract"
            ? { file: { filename: "loyalty-api-openapi.yaml", text: contractText } }
            : { file: { filename: "loyalty-api-guide.md", text: guideText } };
    }
    return handleApiAccess(session, form);
};

export default function ApiAccessPage() {
    const { clients, excluded, environment, baseUrl, maxKeys } = useLoaderData();
    const page = useApiAccess();

    return (
        <s-page heading="API Access">
            <GuideButton topic="api" />
            <s-banner tone="info" heading="Keys give access to customer data">
                Your other apps can read loyalty data here, but can&apos;t change it. Anyone who can open this app in your
                Shopify admin can create keys.{environment === "test" ? " This is a test copy of the app: its keys don't work on your live store." : ""}
            </s-banner>
            <NewKeyCard newKey={page.newKey} onDone={page.dismissKey} />
            <CreateClientCard busy={page.busy} onCreate={page.send} lastSuccess={page.lastSuccess} />
            <ClientsCard clients={clients} maxKeys={maxKeys} busy={page.busy} onSend={page.send} onAsk={page.ask} />
            <ExclusionsCard excluded={excluded} busy={page.busy} onSend={page.send} lastSuccess={page.lastSuccess} />
            <DeveloperCard baseUrl={baseUrl} environment={environment} busy={page.busy} onSend={page.send} />
            <ConfirmModal modalRef={page.confirmRef} confirm={page.confirm} busy={page.busy} onAnswer={page.answer} />
        </s-page>
    );
}
