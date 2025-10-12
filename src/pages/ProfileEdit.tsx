import { ArrowLeft } from 'lucide-react';

interface ProfileEditProps {
  onBack: () => void;
}

export function ProfileEdit({ onBack }: ProfileEditProps) {
  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <button onClick={onBack} className="flex items-center gap-2 text-gray-600 hover:text-gray-900 mb-6">
        <ArrowLeft className="w-5 h-5" />
        戻る
      </button>

      <div className="bg-white rounded-2xl p-8 shadow-sm border border-gray-100">
        <h1 className="text-2xl font-bold mb-4">プロフィールを変更</h1>

        <p className="text-sm text-gray-600 mb-6">ここでプロフィールを編集できます（雛形）。実際の保存処理は実装されていません。</p>

        <div className="space-y-4">
          <div>
            <label className="block text-sm text-gray-700">表示名</label>
            <input className="mt-1 w-full px-3 py-2 border rounded" placeholder="表示名" />
          </div>

          <div>
            <label className="block text-sm text-gray-700">自己紹介</label>
            <textarea className="mt-1 w-full px-3 py-2 border rounded" rows={4} placeholder="自己紹介" />
          </div>

          <div className="flex gap-3">
            <button className="px-4 py-2 bg-gray-100 rounded" onClick={onBack}>キャンセル</button>
            <button className="px-4 py-2 bg-amber-500 text-white rounded">保存（未実装）</button>
          </div>
        </div>
      </div>
    </div>
  );
}
