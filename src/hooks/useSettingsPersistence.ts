import { Dispatch, SetStateAction, useCallback, useEffect, useState } from 'react';
import type { Character, QueueItem, SectionState, VibeTransferImage } from '../types/domain';
import { ensureId } from '../utils/ids';

interface UseSettingsPersistenceParams {
  apiKey: string;
  setApiKey: Dispatch<SetStateAction<string>>;
  prompt: string;
  setPrompt: Dispatch<SetStateAction<string>>;
  negativePrompt: string;
  setNegativePrompt: Dispatch<SetStateAction<string>>;
  model: string;
  setModel: Dispatch<SetStateAction<string>>;
  width: string;
  setWidth: Dispatch<SetStateAction<string>>;
  height: string;
  setHeight: Dispatch<SetStateAction<string>>;
  steps: string;
  setSteps: Dispatch<SetStateAction<string>>;
  scale: string;
  setScale: Dispatch<SetStateAction<string>>;
  sampler: string;
  setSampler: Dispatch<SetStateAction<string>>;
  qualityToggle: boolean;
  setQualityToggle: Dispatch<SetStateAction<boolean>>;
  varietyPlus: boolean;
  setVarietyPlus: Dispatch<SetStateAction<boolean>>;
  outputDir: string;
  setOutputDir: Dispatch<SetStateAction<string>>;
  queueOutputDir: string;
  setQueueOutputDir: Dispatch<SetStateAction<string>>;
  characters: Character[];
  setCharacters: Dispatch<SetStateAction<Character[]>>;
  vibeTransferImages: VibeTransferImage[];
  setVibeTransferImages: Dispatch<SetStateAction<VibeTransferImage[]>>;
  sectionState: SectionState;
  setSectionState: Dispatch<SetStateAction<SectionState>>;
  queueItems: QueueItem[];
  setQueueItems: Dispatch<SetStateAction<QueueItem[]>>;
  batchCount: string;
  setBatchCount: Dispatch<SetStateAction<string>>;
  batchInterval: string;
  setBatchInterval: Dispatch<SetStateAction<string>>;
  queueInterval: string;
  setQueueInterval: Dispatch<SetStateAction<string>>;
  queueFolderName: string;
  setQueueFolderName: Dispatch<SetStateAction<string>>;
  activeTab: string;
  setActiveTab: Dispatch<SetStateAction<string>>;
}

// 画面に表示されているフォーム入力全般（APIキー・プロンプト・モデル設定・
// キャラクタープロンプト・複数プロンプト連続生成のリスト・各セクションの
// 折りたたみ状態など）を起動時に settings.json から読み込み、変更のたびに
// デバウンスして自動保存するロジック。旧アプリの「ユーザーが編集をやめて
// から少し経ったら保存する」という挙動を、各フィールドごとに保存呼び出しを
// 配線することなく再現している。
export function useSettingsPersistence({
  apiKey,
  setApiKey,
  prompt,
  setPrompt,
  negativePrompt,
  setNegativePrompt,
  model,
  setModel,
  width,
  setWidth,
  height,
  setHeight,
  steps,
  setSteps,
  scale,
  setScale,
  sampler,
  setSampler,
  qualityToggle,
  setQualityToggle,
  varietyPlus,
  setVarietyPlus,
  outputDir,
  setOutputDir,
  queueOutputDir,
  setQueueOutputDir,
  characters,
  setCharacters,
  vibeTransferImages,
  setVibeTransferImages,
  sectionState,
  setSectionState,
  queueItems,
  setQueueItems,
  batchCount,
  setBatchCount,
  batchInterval,
  setBatchInterval,
  queueInterval,
  setQueueInterval,
  queueFolderName,
  setQueueFolderName,
  activeTab,
  setActiveTab,
}: UseSettingsPersistenceParams) {
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  useEffect(() => {
    (async () => {
      const settings = await window.api.loadSettings();
      if (settings.apiKey) setApiKey(settings.apiKey);
      if (settings.prompt) setPrompt(settings.prompt);
      if (settings.negativePrompt) setNegativePrompt(settings.negativePrompt);
      if (settings.model) setModel(settings.model);
      if (settings.width) setWidth(settings.width);
      if (settings.height) setHeight(settings.height);
      if (settings.steps) setSteps(settings.steps);
      if (settings.scale) setScale(settings.scale);
      if (settings.sampler) setSampler(settings.sampler);
      if (typeof settings.qualityToggle === 'boolean') setQualityToggle(settings.qualityToggle);
      if (typeof settings.varietyPlus === 'boolean') setVarietyPlus(settings.varietyPlus);
      if (settings.outputDir) setOutputDir(settings.outputDir);
      if (settings.queueOutputDir) setQueueOutputDir(settings.queueOutputDir);
      if (Array.isArray(settings.characters)) {
        // 古い保存済み設定はキャラクターごとのid（Reactのリストキーとして
        // 使用）より前のものなので、既存のキャラクターにも安定したキーが
        // つくように補完する。
        setCharacters(settings.characters.map((c: Character) => ensureId(c)));
      }
      if (Array.isArray(settings.vibeTransferImages)) {
        // 古い保存済み設定はidより前のものなので、既存の参照画像にも
        // 安定したキーがつくように補完する。
        setVibeTransferImages(
          settings.vibeTransferImages.map((v: VibeTransferImage) => ensureId(v))
        );
      }
      if (Array.isArray(settings.queueItems) && settings.queueItems.length > 0) {
        // 古い保存済み設定は行ごと/キャラクターごとのidより前のものなので、
        // 既存の行にも安定したキーがつくように補完する。同様に、行ごとの
        // AIポーション参照画像（vibeTransferImages）が無い古い設定は空配列で
        // 補完する。
        setQueueItems(
          settings.queueItems.map((item: QueueItem) => ({
            ...ensureId(item),
            characters: (item.characters || []).map(ensureId),
            vibeTransferImages: (item.vibeTransferImages || []).map(ensureId),
          }))
        );
      }
      if (settings.sectionState) {
        setSectionState((prev) => ({ ...prev, ...settings.sectionState }));
      }
      if (settings.batchCount) setBatchCount(settings.batchCount);
      if (settings.batchInterval) setBatchInterval(settings.batchInterval);
      if (settings.queueInterval) setQueueInterval(settings.queueInterval);
      if (settings.queueFolderName) setQueueFolderName(settings.queueFolderName);
      if (settings.activeTab) setActiveTab(settings.activeTab);
      setSettingsLoaded(true);
    })();
    // 起動時に1回だけ読み込む処理であり、setXxx群はすべてApp.tsx側の
    // useStateが返す安定した関数（呼び出し元をまたいでも同一性が変わらない）
    // なので依存配列には含めない。setQueueItems/setCharactersのみ、その値を
    // 読み込み後の補完処理内で直接参照しているため明示している。
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [setQueueItems, setCharacters, setVibeTransferImages]);

  const currentSettings = useCallback(
    () => ({
      apiKey,
      prompt,
      negativePrompt,
      model,
      width,
      height,
      steps,
      scale,
      sampler,
      qualityToggle,
      varietyPlus,
      outputDir,
      queueOutputDir,
      characters,
      vibeTransferImages,
      sectionState,
      queueItems,
      batchCount,
      batchInterval,
      queueInterval,
      queueFolderName,
      activeTab,
    }),
    [
      apiKey,
      prompt,
      negativePrompt,
      model,
      width,
      height,
      steps,
      scale,
      sampler,
      qualityToggle,
      varietyPlus,
      outputDir,
      queueOutputDir,
      characters,
      vibeTransferImages,
      sectionState,
      queueItems,
      batchCount,
      batchInterval,
      queueInterval,
      queueFolderName,
      activeTab,
    ]
  );

  useEffect(() => {
    if (!settingsLoaded) return undefined;
    const id = setTimeout(() => window.api.saveSettings(currentSettings()), 300);
    return () => clearTimeout(id);
  }, [settingsLoaded, currentSettings]);

  async function handleChooseOutputDir() {
    const dir = await window.api.chooseOutputFolder();
    if (dir) setOutputDir(dir);
  }

  async function handleChooseQueueOutputDir() {
    const dir = await window.api.chooseOutputFolder();
    if (dir) setQueueOutputDir(dir);
  }

  return { settingsLoaded, currentSettings, handleChooseOutputDir, handleChooseQueueOutputDir };
}
