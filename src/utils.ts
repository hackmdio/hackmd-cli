import type {ApiFolderOrder} from '@hackmd/api'

import fs from 'fs-extra'
import {homedir, tmpdir} from 'node:os'
import path from 'node:path'

export function getConfigFilePath() {
  const configDir = process.env.HMD_CLI_CONFIG_DIR ? process.env.HMD_CLI_CONFIG_DIR || '' : path.join(homedir(), '.hackmd')

  const configPath = path.join(configDir, 'config.json')

  // The folder may already exist without config.json, for example when another tool created it.
  // config.json holds the access token, so only the user may read the folder and the file.
  fs.mkdirSync(configDir, {mode: 0o700, recursive: true})
  try {
    fs.writeFileSync(configPath, JSON.stringify({}), {flag: 'wx', mode: 0o600})
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'EEXIST') throw error
  }

  return configPath
}

export function setAccessTokenConfig(token: string) {
  const configFilePath = getConfigFilePath()
  const configContent = fs.readFileSync(configFilePath, 'utf8')
  const newConfigFile = JSON.parse(configContent)
  newConfigFile.accessToken = token

  // Write a private copy, then swap it in, so a failed write never leaves a broken or readable file.
  const temporaryPath = `${configFilePath}.${process.pid}.tmp`
  try {
    fs.writeFileSync(temporaryPath, JSON.stringify(newConfigFile, null, 2), {flag: 'wx', mode: 0o600})
    fs.renameSync(temporaryPath, configFilePath)
  } finally {
    fs.rmSync(temporaryPath, {force: true})
  }
}

export function safeStdinRead() {
  let result
  try {
    result = fs.readFileSync(process.stdin.fd).toString()
  } catch {}

  return result
}

// generate temporary markdown file in /tmp directory
export function temporaryMD() {
  const tmpDir = tmpdir()
  const filename = `temp_${Math.random().toString(36).slice(2)}.md`
  const filePath = path.join(tmpDir, filename)

  return filePath
}

export function parseFolderOrder(order: string): ApiFolderOrder {
  const parsed = JSON.parse(order)

  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('Folder order must be a JSON object')
  }

  for (const [key, value] of Object.entries(parsed)) {
    if (!Array.isArray(value) || !value.every(item => typeof item === 'string')) {
      throw new Error(`Folder order entry "${key}" must be an array of folder ids`)
    }
  }

  return parsed as ApiFolderOrder
}
