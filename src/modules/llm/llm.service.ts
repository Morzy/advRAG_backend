import { Injectable, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '../../config/config.service';
import { BaseChatModel } from '@langchain/core/language_models/chat_models';
import { HumanMessage, SystemMessage, BaseMessage } from '@langchain/core/messages';

@Injectable()
export class LlmService implements OnModuleInit {
  private model: BaseChatModel;

  constructor(private configService: ConfigService) {}

  async onModuleInit() {
    this.model = await this.buildModel();
  }

  private async buildModel(): Promise<BaseChatModel> {
    const { provider, model, apiKey, apiUrl } = this.configService.llm;

    switch (provider) {
      case 'alibaba_tongyi': {
        const { ChatAlibabaTongyi } = await import('@langchain/community/chat_models/alibaba_tongyi');
        const opts: Record<string, unknown> = { model, alibabaApiKey: apiKey };
        if (apiUrl) opts.apiUrl = apiUrl;
        return new ChatAlibabaTongyi(opts);
      }
      default:
        throw new Error(`Unsupported LLM provider: "${provider}". Supported: alibaba_tongyi`);
    }
  }

  getModel(): BaseChatModel {
    return this.model;
  }

  async chat(systemPrompt: string, userMessage: string): Promise<string> {
    const messages: BaseMessage[] = [
      new SystemMessage(systemPrompt),
      new HumanMessage(userMessage),
    ];
    const response = await this.model.invoke(messages);
    return typeof response.content === 'string'
      ? response.content
      : JSON.stringify(response.content);
  }
}
