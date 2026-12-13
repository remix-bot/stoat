import { CommandBuilder } from "../src/CommandHandler.mjs";

export const command = new CommandBuilder()
  .setName("dp")
  .setDescription("Sets the default provider for media commands.", "commands.loop")
  .addChoiceOption(opt =>
    opt.setName("provider")
      .addChoices("ytm", "yt", "scld")
      .setDescription("Specifies the new provider used globally. If unspecified, the current provider will be returned.")
      .setRequired(false))
  .addRequirement(r =>
    r.setOwnerOnly(true));
export const run = async function(message, data) {
  const newProvider = data.get("provider").value;
  if (!newProvider) {
    message.replyEmbed(`Current global provider is: \`${this.currentProvider}\``);
    return;
  }
  this.currentProvider = newProvider;
  message.replyEmbed(`Global provider is now: \`${this.currentProvider}\``);
}
