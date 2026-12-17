import {expect} from 'chai'
import * as fs from 'fs-extra'
import http from 'node:http'
import {AddressInfo} from 'node:net'
import path from 'node:path'

import HackMDCommand from '../src/command'
import CallCommand from '../src/commands/api/call'
import config from '../src/config'
import {tempDir} from './utils'

const user = {id: 'user-id', name: 'User'}

describe('Saving the access token after a successful request', () => {
  let server: http.Server
  let originalConfig: typeof config
  let originalConfigDir: string | undefined

  before(async () => {
    server = http.createServer((_request, response) => {
      response.writeHead(200, {'Content-Type': 'application/json'})
      response.end(JSON.stringify(user))
    })
    await new Promise<void>(resolve => {
      server.listen(0, '127.0.0.1', resolve)
    })
  })

  after(() => {
    server.close()
  })

  beforeEach(() => {
    originalConfig = {...config}
    originalConfigDir = process.env.HMD_CLI_CONFIG_DIR
    config.accessToken = undefined
    config.hackmdAPIEndpointURL = `http://127.0.0.1:${(server.address() as AddressInfo).port}`

    // A folder inside a regular file cannot be created, even by root, so saving the token fails.
    const file = path.join(tempDir(), 'file')
    fs.writeFileSync(file, '')
    process.env.HMD_CLI_CONFIG_DIR = path.join(file, 'hackmd')
  })

  afterEach(() => {
    Object.assign(config, originalConfig)
    if (originalConfigDir === undefined) delete process.env.HMD_CLI_CONFIG_DIR
    else process.env.HMD_CLI_CONFIG_DIR = originalConfigDir
  })

  it('reports why the token could not be saved instead of blaming the credentials', async () => {
    const command = Object.create(HackMDCommand.prototype) as HackMDCommand
    Object.assign(command, {getAccessToken: async () => 'my-token'})

    let failure: Error | undefined
    try {
      await command.getAPIClient()
    } catch (error) {
      failure = error as Error
    }

    expect(failure?.message).to.match(/ENOTDIR/)
  })

  it('api call prints the result and warns when the token could not be saved', async () => {
    const output: string[] = []
    const warnings: string[] = []
    const command = {
      error(error: Error | string): never {
        throw typeof error === 'string' ? new Error(error) : error
      },
      getAccessToken: async () => 'my-token',
      log: (message = '') => output.push(message),
      parse: async () => ({args: {operationId: 'GetMe'}, flags: {}}),
      warn: (message: string) => warnings.push(message),
    } as unknown as CallCommand

    await CallCommand.prototype.run.call(command)

    expect(JSON.parse(output.join('\n'))).to.deep.equal(user)
    expect(warnings).to.have.length(1)
    expect(warnings[0]).to.match(/Could not save the access token: .*ENOTDIR/)
  })
})
