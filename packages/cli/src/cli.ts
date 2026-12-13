#!/usr/bin/env node
/**
 * advancement-share-datapack CLI 実行エントリーポイント。
 */

import { runCli } from './index.js';

process.exitCode = runCli(process.argv.slice(2));
