import assert from "node:assert/strict";
import { normalChatPolicy } from "../src/services/chatContext.ts";

const ordinary = normalChatPolicy("Explique-moi la différence entre ces deux options.", "medium", false);
assert.equal(ordinary.social, false);
assert.match(ordinary.instruction, /assistant agentique/);
assert.match(ordinary.instruction, /Réponds d’abord au fond/);
assert.match(ordinary.instruction, /Garde la langue de l’utilisateur/);
assert.match(ordinary.instruction, /distingue les faits des hypothèses/);
assert.match(ordinary.instruction, /format et le niveau de détail explicitement demandés/);

const social = normalChatPolicy("Bonjour", "ultra", false);
assert.equal(social.social, true);
assert.equal(social.effort, "low");
assert.equal(social.maxOutputTokens, 128);
assert.doesNotMatch(social.instruction, /assistant agentique/);

const withTask = normalChatPolicy("Salut, écris un script pour renommer ces fichiers.", "high", false);
assert.equal(withTask.social, false, "a greeting must not suppress a real task");
assert.match(withTask.instruction, /assistant agentique/);

console.log("Response style: 3 contract groups passed.");
