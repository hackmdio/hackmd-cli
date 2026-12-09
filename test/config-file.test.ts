import {expect} from 'chai'
import * as fs from 'fs-extra'
import path from 'node:path'

import {getConfigFilePath, setAccessTokenConfig} from '../src/utils'
import {tempDir} from './utils'

const isWindows = process.platform === 'win32'
const permissions = (file: string) => fs.statSync(file).mode.toString(8).slice(-3)

describe('Config file', () => {
  let originalConfigDir: string | undefined

  beforeEach(() => {
    originalConfigDir = process.env.HMD_CLI_CONFIG_DIR
  })

  afterEach(() => {
    if (originalConfigDir === undefined) delete process.env.HMD_CLI_CONFIG_DIR
    else process.env.HMD_CLI_CONFIG_DIR = originalConfigDir
  })

  it('creates config.json when the folder exists without it', () => {
    const configDir = tempDir()
    process.env.HMD_CLI_CONFIG_DIR = configDir

    const configPath = getConfigFilePath()

    expect(configPath).to.equal(path.join(configDir, 'config.json'))
    expect(fs.readJsonSync(configPath)).to.deep.equal({})
  })

  it('saves the access token when the folder exists without config.json', () => {
    const configDir = tempDir()
    process.env.HMD_CLI_CONFIG_DIR = configDir

    setAccessTokenConfig('my-token')

    expect(fs.readJsonSync(path.join(configDir, 'config.json'))).to.deep.equal({accessToken: 'my-token'})
  })

  it('keeps an existing config.json', () => {
    const configDir = tempDir()
    process.env.HMD_CLI_CONFIG_DIR = configDir
    const configPath = path.join(configDir, 'config.json')
    fs.writeJsonSync(configPath, {hackmdAPIEndpointURL: 'https://example.com/v1'})

    getConfigFilePath()
    setAccessTokenConfig('my-token')

    expect(fs.readJsonSync(configPath)).to.deep.equal({
      accessToken: 'my-token',
      hackmdAPIEndpointURL: 'https://example.com/v1',
    })
  })

  if (!isWindows) {
    it('creates a new folder and config.json that only the user can read', () => {
      const configDir = path.join(tempDir(), 'hackmd')
      process.env.HMD_CLI_CONFIG_DIR = configDir

      const configPath = getConfigFilePath()

      expect(permissions(configDir)).to.equal('700')
      expect(permissions(configPath)).to.equal('600')
    })

    it('makes config.json private when saving the access token', () => {
      const configDir = tempDir()
      process.env.HMD_CLI_CONFIG_DIR = configDir
      const configPath = path.join(configDir, 'config.json')
      fs.writeJsonSync(configPath, {}, {mode: 0o644})
      fs.chmodSync(configPath, 0o644)

      setAccessTokenConfig('my-token')

      expect(permissions(configPath)).to.equal('600')
    })
  }
})
