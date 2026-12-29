// Run after `npm run build`: npm test
// Checks how a 403 upgrade_required body becomes an n8n error message.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { handleApiErrors, upgradeTierFromBody } = require('../dist/nodes/LiveTennisApi/resources/shared.js');

const context = {
	getNode: () => ({
		id: 'test',
		name: 'Live Tennis API',
		type: 'n8n-nodes-livetennisapi.liveTennisApi',
		typeVersion: 1,
		position: [0, 0],
		parameters: {},
	}),
};

async function errorFor(body, statusCode = 403) {
	try {
		await handleApiErrors.call(context, [], { statusCode, headers: {}, body });
	} catch (error) {
		return error;
	}
	assert.fail('expected handleApiErrors to throw');
}

test('a 403 body naming ultra gives a message naming ULTRA', async () => {
	const error = await errorFor({ error: 'upgrade_required', upgrade_tier: 'ultra' });
	assert.equal(error.message, 'This operation needs the ULTRA plan');
	assert.match(error.description, /Upgrade at https:\/\/livetennisapi\.com\/subscribe\/upgrade\./);
});

test('a 403 body naming no plan says a higher plan', async () => {
	for (const body of [
		{ error: 'upgrade_required' },
		{ error: 'upgrade_required', upgrade_tier: 'platinum' },
		{ error: 'upgrade_required', upgrade_tier: '' },
	]) {
		const error = await errorFor(body);
		assert.equal(error.message, 'This operation needs a higher plan');
	}
});

test('the plan is trimmed and read in any case', async () => {
	const error = await errorFor({ error: 'upgrade_required', upgrade_tier: ' Pro ' });
	assert.equal(error.message, 'This operation needs the PRO plan');
	assert.equal(upgradeTierFromBody({ upgrade_tier: 'basic' }), 'BASIC');
	assert.equal(upgradeTierFromBody({ upgrade_tier: 'FREE' }), 'FREE');
	assert.equal(upgradeTierFromBody({ upgrade_tier: 'gold' }), null);
	assert.equal(upgradeTierFromBody({ upgrade_tier: 3 }), null);
	assert.equal(upgradeTierFromBody({}), null);
});

test('a RapidAPI 403 points at the RapidAPI listing', async () => {
	const error = await errorFor({
		error: 'upgrade_required',
		upgrade_tier: 'ultra',
		upgrade_channel: 'rapidapi',
	});
	assert.equal(error.message, 'This operation needs the ULTRA plan');
	assert.match(error.description, /RapidAPI listing/);
});
