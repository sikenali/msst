<script setup lang="ts">
import { RiFileCopyLine } from '@remixicon/vue'

// 完整票面内容（品牌区 / 期次 / 投注信息 / 号码区 / 公益信息 / 条码），弹框与行内模式共用
interface Props {
  lotteryType: 'ssq' | 'dlt'
  issueNumber: string
  drawDate: string
  ticketCode: string
  betTypeText: string
  mode: 'single' | 'multiple' | 'dantuo'
  notes: number
  comboNoteCount: number
  overLimit: boolean
  charityAmount: string
  ticketTime: string
  numbers: any[]
  betValueClass: string
  totalAmount: number
}

defineProps<Props>()

const emit = defineEmits<{ (e: 'copy'): void }>()

const ssqLogo = '/ssq.png'
const dltLogo = '/dlt.png'
const sloganImg = '/msst.png'
</script>

<template>
  <div class="result-card">
    <div class="ticket-container">
      <!-- 顶部品牌区 -->
      <div class="brand-header">
        <div class="ticket-logo-area">
          <img :src="lotteryType === 'ssq' ? ssqLogo : dltLogo" alt="彩票Logo" class="logo-img" crossorigin="anonymous" />
        </div>
        <div class="title-area">
          <h3 class="lottery-title" :class="lotteryType === 'dlt' ? 'lottery-title--dlt' : ''">{{ lotteryType === 'ssq' ? '中国福利彩票' : '中国体育彩票' }}</h3>
        </div>
        <div class="slogan-area">
          <img :src="sloganImg" alt="宣传标语" class="slogan-img" />
        </div>
      </div>

      <!-- 顶部分隔线 -->
      <div class="spacer-h16"></div>
      <div class="divider"></div>
      <div class="spacer-h12"></div>

      <!-- 期次开奖信息区 -->
      <div class="issue-section">
        <div class="issue-row">
          <div class="issue-info">
            <span class="issue-num">第 <span class="issue-num-value" :class="{ 'issue-num-value--dlt': lotteryType === 'dlt' }">{{ issueNumber }}</span> 期</span>
          </div>
          <div class="date-info">
            <span class="date-text"><span class="date-label">开奖时间：</span><span class="date-value">{{ drawDate }}</span></span>
          </div>
        </div>
        <div class="spacer-h8"></div>
        <div class="code-row">
          <span class="code-text">{{ ticketCode }}</span>
        </div>
      </div>

      <!-- 信息区分隔线 -->
      <div class="spacer-h16"></div>
      <div class="divider"></div>
      <div class="spacer-h12"></div>

      <!-- 投注信息区 -->
      <div class="betting-section">
        <div class="bet-row">
          <div class="bet-type-group">
            <span class="bet-label">投注类型：</span>
            <span class="bet-mode-icon" v-if="mode === 'single'">✓</span>
            <span class="bet-mode-icon" v-else-if="mode === 'multiple'">⚡</span>
            <span class="bet-mode-icon" v-else>🎯</span>
            <span class="bet-value" :class="betValueClass">{{ betTypeText }}</span>
          </div>
          <div class="multiplier-group">
            <span class="bet-label">倍数：</span>
            <span class="bet-value" :class="betValueClass">1 倍</span>
          </div>
        </div>
        <!-- 复式/胆拖显示组合注数（引擎组合层 noteCount 为真源） -->
        <div class="bet-row bet-combo-row" v-if="mode !== 'single'">
          <span class="bet-label">
            <template v-if="mode === 'dantuo'">胆拖组数：</template>
            <template v-else>组合注数：</template>
          </span>
          <span class="bet-combo-count">{{ mode === 'dantuo' ? notes : comboNoteCount }} {{ mode === 'dantuo' ? '组' : '注' }}</span>
          <template v-if="mode === 'dantuo'">
            <span class="bet-label bet-combo-separator">组合注数：</span>
            <span class="bet-combo-count bet-combo-total">{{ comboNoteCount }} 注</span>
          </template>
        </div>
        <!-- 注数超限提示 -->
        <div class="bet-row bet-overlimit-row" v-if="overLimit">
          <span class="bet-label bet-overlimit-text">注数过多，请减少选号（≤200）</span>
        </div>
        <div class="spacer-h8"></div>
        <div class="amount-row">
          <span class="amount-text" :class="lotteryType === 'dlt' ? 'amount-text--dlt' : ''">合计 {{ totalAmount }} 元</span>
          <button v-lg class="copy-btn" @click="emit('copy')">
            <RiFileCopyLine class="copy-icon" />
            <span class="copy-btn-tooltip">一键复制</span>
          </button>
        </div>
        <!-- 胆拖模式提示 -->
        <div class="dantuo-tip" v-if="mode === 'dantuo'">
          <span class="dantuo-tip-icon">💡</span>
          <span class="dantuo-tip-text">胆码为必选号码，拖码为可选号码，系统会自动组合所有可能</span>
        </div>
      </div>

      <!-- 投注区分隔线 -->
      <div class="spacer-h16"></div>
      <div class="divider"></div>
      <div class="spacer-h12"></div>

      <!-- 号码展示区 -->
      <div class="numbers-section">
        <div v-for="(note, index) in numbers" :key="index" class="note-row">

          <!-- 双色球 -->
          <template v-if="lotteryType === 'ssq'">
            <div class="red-balls">
              <template v-for="(num, i) in note.red" :key="i">
                <div
                  class="ball ball--red"
                  :class="{
                    'ball-banker': note.redBanker && note.redBanker.includes(num),
                    'ball-drag': note.redDrag && note.redDrag.includes(num)
                  }"
                >
                  <span class="ball-text">{{ String(num).padStart(2, '0') }}</span>
                  <!-- 胆拖标识 -->
                  <span v-if="note.redBanker && note.redBanker.includes(num)" class="ball-tag ball-tag--banker">胆</span>
                  <span v-else-if="note.redDrag && note.redDrag.includes(num)" class="ball-tag ball-tag--drag">拖</span>
                </div>
                <div v-if="Number(i) < note.red.length - 1" class="ball-spacer"></div>
              </template>
            </div>
            <div class="note-separator">+</div>
            <div class="blue-balls">
              <template v-if="note.blue && note.blue.length > 0">
                <template v-for="(num, i) in note.blue" :key="i">
                  <div class="ball ball--blue">
                    <span class="ball-text">{{ String(num).padStart(2, '0') }}</span>
                  </div>
                  <div v-if="Number(i) < note.blue.length - 1" class="ball-spacer"></div>
                </template>
              </template>
            </div>
          </template>

          <!-- 大乐透 -->
          <template v-else>
            <div class="red-balls">
              <template v-for="(num, i) in note.front" :key="i">
                <div 
                  class="ball ball--red" 
                  :class="{ 
                    'ball-banker': note.frontBanker && note.frontBanker.includes(num),
                    'ball-drag': note.frontDrag && note.frontDrag.includes(num)
                  }"
                >
                  <span class="ball-text">{{ String(num).padStart(2, '0') }}</span>
                  <!-- 胆拖标识 -->
                  <span v-if="note.frontBanker && note.frontBanker.includes(num)" class="ball-tag ball-tag--banker">胆</span>
                  <span v-else-if="note.frontDrag && note.frontDrag.includes(num)" class="ball-tag ball-tag--drag">拖</span>
                </div>
                <div v-if="Number(i) < note.front.length - 1" class="ball-spacer"></div>
              </template>
            </div>
            <div class="note-separator">+</div>
            <div class="spacer-w8"></div>
            <div class="blue-balls">
              <template v-if="note.back && note.back.length > 0">
                <template v-for="(num, i) in note.back" :key="i">
                  <div class="ball ball--blue">
                    <span class="ball-text">{{ String(num).padStart(2, '0') }}</span>
                  </div>
                  <div v-if="Number(i) < note.back.length - 1" class="ball-spacer"></div>
                </template>
              </template>
            </div>
          </template>
        </div>
      </div>

      <!-- 号码区分隔线 -->
      <div class="spacer-h24"></div>
      <div class="divider"></div>
      <div class="spacer-h12"></div>

      <!-- 公益销售信息区 -->
      <div class="public-info">
        <div class="charity-row">
          <span class="charity-text" :class="lotteryType === 'dlt' ? 'charity-text--dlt' : ''">
            <span class="charity-label">感谢您为社会公益事业贡献</span>
            <span class="charity-amount">{{ charityAmount }} 元</span>
          </span>
        </div>
        <div class="spacer-h8"></div>
        <div class="station-row">
          <span class="station-text">销售站点：{{ lotteryType === 'ssq' ? '佛门重地' : '洞天福地' }}</span>
          <span class="spacer-w16"></span>
          <span class="station-text">机号：88888888</span>
          <span class="spacer-w16"></span>
          <span class="station-text">操作员：主任严选</span>
        </div>
        <div class="spacer-h4"></div>
        <div class="time-row">
          <span class="time-text">出票时间：{{ ticketTime }}</span>
        </div>
      </div>

      <!-- 底部防伪区 -->
      <div class="spacer-h20"></div>
      <div class="barcode-section">
        <div class="barcode-visual">
          <svg class="barcode-svg" viewBox="0 0 389 40" xmlns="http://www.w3.org/2000/svg">
            <rect x="0" y="0" width="2" height="40" fill="#000000"/>
            <rect x="4" y="0" width="1" height="40" fill="#000000"/>
            <rect x="7" y="0" width="3" height="40" fill="#000000"/>
            <rect x="12" y="0" width="1" height="40" fill="#000000"/>
            <rect x="15" y="0" width="2" height="40" fill="#000000"/>
            <rect x="19" y="0" width="1" height="40" fill="#000000"/>
            <rect x="22" y="0" width="1" height="40" fill="#000000"/>
            <rect x="25" y="0" width="3" height="40" fill="#000000"/>
            <rect x="30" y="0" width="2" height="40" fill="#000000"/>
            <rect x="34" y="0" width="1" height="40" fill="#000000"/>
            <rect x="37" y="0" width="2" height="40" fill="#000000"/>
            <rect x="41" y="0" width="1" height="40" fill="#000000"/>
            <rect x="44" y="0" width="3" height="40" fill="#000000"/>
            <rect x="49" y="0" width="1" height="40" fill="#000000"/>
            <rect x="52" y="0" width="2" height="40" fill="#000000"/>
            <rect x="56" y="0" width="1" height="40" fill="#000000"/>
            <rect x="59" y="0" width="1" height="40" fill="#000000"/>
            <rect x="62" y="0" width="3" height="40" fill="#000000"/>
            <rect x="67" y="0" width="2" height="40" fill="#000000"/>
            <rect x="71" y="0" width="1" height="40" fill="#000000"/>
            <rect x="74" y="0" width="2" height="40" fill="#000000"/>
            <rect x="78" y="0" width="1" height="40" fill="#000000"/>
            <rect x="81" y="0" width="3" height="40" fill="#000000"/>
            <rect x="86" y="0" width="1" height="40" fill="#000000"/>
            <rect x="89" y="0" width="2" height="40" fill="#000000"/>
            <rect x="93" y="0" width="1" height="40" fill="#000000"/>
            <rect x="96" y="0" width="1" height="40" fill="#000000"/>
            <rect x="99" y="0" width="3" height="40" fill="#000000"/>
            <rect x="104" y="0" width="2" height="40" fill="#000000"/>
            <rect x="108" y="0" width="1" height="40" fill="#000000"/>
            <rect x="111" y="0" width="2" height="40" fill="#000000"/>
            <rect x="115" y="0" width="1" height="40" fill="#000000"/>
            <rect x="118" y="0" width="3" height="40" fill="#000000"/>
            <rect x="123" y="0" width="1" height="40" fill="#000000"/>
            <rect x="126" y="0" width="2" height="40" fill="#000000"/>
            <rect x="130" y="0" width="1" height="40" fill="#000000"/>
            <rect x="133" y="0" width="1" height="40" fill="#000000"/>
            <rect x="136" y="0" width="3" height="40" fill="#000000"/>
            <rect x="141" y="0" width="2" height="40" fill="#000000"/>
            <rect x="145" y="0" width="1" height="40" fill="#000000"/>
            <rect x="148" y="0" width="2" height="40" fill="#000000"/>
            <rect x="152" y="0" width="1" height="40" fill="#000000"/>
            <rect x="155" y="0" width="3" height="40" fill="#000000"/>
            <rect x="160" y="0" width="1" height="40" fill="#000000"/>
            <rect x="163" y="0" width="2" height="40" fill="#000000"/>
            <rect x="167" y="0" width="1" height="40" fill="#000000"/>
            <rect x="170" y="0" width="1" height="40" fill="#000000"/>
            <rect x="173" y="0" width="3" height="40" fill="#000000"/>
            <rect x="178" y="0" width="2" height="40" fill="#000000"/>
            <rect x="182" y="0" width="1" height="40" fill="#000000"/>
            <rect x="185" y="0" width="2" height="40" fill="#000000"/>
            <rect x="189" y="0" width="1" height="40" fill="#000000"/>
            <rect x="192" y="0" width="3" height="40" fill="#000000"/>
            <rect x="197" y="0" width="1" height="40" fill="#000000"/>
            <rect x="200" y="0" width="2" height="40" fill="#000000"/>
            <rect x="204" y="0" width="1" height="40" fill="#000000"/>
            <rect x="207" y="0" width="1" height="40" fill="#000000"/>
            <rect x="210" y="0" width="3" height="40" fill="#000000"/>
            <rect x="215" y="0" width="2" height="40" fill="#000000"/>
            <rect x="219" y="0" width="1" height="40" fill="#000000"/>
            <rect x="222" y="0" width="2" height="40" fill="#000000"/>
            <rect x="226" y="0" width="1" height="40" fill="#000000"/>
            <rect x="229" y="0" width="3" height="40" fill="#000000"/>
            <rect x="234" y="0" width="1" height="40" fill="#000000"/>
            <rect x="237" y="0" width="2" height="40" fill="#000000"/>
            <rect x="241" y="0" width="1" height="40" fill="#000000"/>
            <rect x="244" y="0" width="1" height="40" fill="#000000"/>
            <rect x="247" y="0" width="3" height="40" fill="#000000"/>
            <rect x="252" y="0" width="2" height="40" fill="#000000"/>
            <rect x="256" y="0" width="1" height="40" fill="#000000"/>
            <rect x="259" y="0" width="2" height="40" fill="#000000"/>
            <rect x="263" y="0" width="1" height="40" fill="#000000"/>
            <rect x="266" y="0" width="3" height="40" fill="#000000"/>
            <rect x="271" y="0" width="1" height="40" fill="#000000"/>
            <rect x="274" y="0" width="2" height="40" fill="#000000"/>
            <rect x="278" y="0" width="1" height="40" fill="#000000"/>
            <rect x="281" y="0" width="1" height="40" fill="#000000"/>
            <rect x="284" y="0" width="3" height="40" fill="#000000"/>
            <rect x="289" y="0" width="2" height="40" fill="#000000"/>
            <rect x="293" y="0" width="1" height="40" fill="#000000"/>
            <rect x="296" y="0" width="2" height="40" fill="#000000"/>
            <rect x="300" y="0" width="1" height="40" fill="#000000"/>
            <rect x="303" y="0" width="3" height="40" fill="#000000"/>
            <rect x="308" y="0" width="1" height="40" fill="#000000"/>
            <rect x="311" y="0" width="2" height="40" fill="#000000"/>
            <rect x="315" y="0" width="1" height="40" fill="#000000"/>
            <rect x="318" y="0" width="1" height="40" fill="#000000"/>
            <rect x="321" y="0" width="3" height="40" fill="#000000"/>
            <rect x="326" y="0" width="2" height="40" fill="#000000"/>
            <rect x="330" y="0" width="1" height="40" fill="#000000"/>
            <rect x="333" y="0" width="2" height="40" fill="#000000"/>
            <rect x="337" y="0" width="1" height="40" fill="#000000"/>
            <rect x="340" y="0" width="3" height="40" fill="#000000"/>
            <rect x="345" y="0" width="1" height="40" fill="#000000"/>
            <rect x="348" y="0" width="2" height="40" fill="#000000"/>
            <rect x="352" y="0" width="1" height="40" fill="#000000"/>
            <rect x="355" y="0" width="1" height="40" fill="#000000"/>
            <rect x="358" y="0" width="3" height="40" fill="#000000"/>
            <rect x="363" y="0" width="2" height="40" fill="#000000"/>
            <rect x="367" y="0" width="1" height="40" fill="#000000"/>
            <rect x="370" y="0" width="2" height="40" fill="#000000"/>
            <rect x="374" y="0" width="1" height="40" fill="#000000"/>
            <rect x="377" y="0" width="3" height="40" fill="#000000"/>
            <rect x="382" y="0" width="1" height="40" fill="#000000"/>
            <rect x="385" y="0" width="2" height="40" fill="#000000"/>
            <rect x="388" y="0" width="1" height="40" fill="#000000"/>
          </svg>
        </div>
        <div class="spacer-h8"></div>
        <div class="barcode-text">
          仅供娱乐  理性购彩
        </div>
      </div>
    </div>
  </div>
</template>

<style scoped>/* 号码展示区 */
.result-card {

  width: 100%;
  border-radius: 12px;
  padding: 0;
  background: rgba(255, 255, 255, 0.3);
  backdrop-filter: blur(14px) saturate(180%);
  -webkit-backdrop-filter: blur(14px) saturate(180%);
  border: 1px solid rgba(255, 255, 255, 0.45);
  box-shadow: 0 4px 20px rgba(0,0,0,0.06);
  box-sizing: border-box;
  overflow: hidden;

}.ticket-container {

  padding: 8px 10px;
  display: flex;
  flex-direction: column;
  align-items: flex-start;

}/* 顶部品牌区 */
.brand-header {

  width: 100%;
  height: 48px;
  display: flex;
  align-items: center;
  justify-content: space-between;

}.ticket-logo-area {

  width: 42px;
  height: 42px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.6);
  padding: 3px;
  box-sizing: border-box;

}.logo-img {

  width: 100%;
  height: 100%;
  object-fit: contain;
  border-radius: 6px;

}.title-area {

  flex: 1;
  display: flex;
  align-items: center;
  justify-content: center;

}.lottery-title {

  font-size: 16px;
  font-weight: 900;
  background: linear-gradient(90deg, rgba(239,68,68,1) 0%, rgba(245,158,11,1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  font-family: var(--font-cn);
  line-height: 1.2;
  margin: 0;

}.lottery-title--dlt {

  background: linear-gradient(90deg, rgba(59,130,246,1) 0%, rgba(99,102,241,1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;

}.slogan-area {

  width: 42px;
  height: 42px;
  flex-shrink: 0;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.55);
  border: 1px solid rgba(255, 255, 255, 0.6);
  padding: 3px;
  box-sizing: border-box;

}.slogan-img {

  width: 100%;
  height: 100%;
  object-fit: contain;
  border-radius: 6px;

}/* 分隔线和间距 */
.divider {

  width: 100%;
  height: 1px;
  background: #D1D5DB;

}.spacer-h4 {
 height: 2px; width: 100%; 
}.spacer-h8 {
 height: 3px; width: 100%; 
}.spacer-h12 {
 height: 4px; width: 100%; 
}.spacer-h16 {
 height: 4px; width: 100%; 
}.spacer-h20 {
 height: 4px; width: 100%; 
}.spacer-h24 {
 height: 6px; width: 100%; 
}.spacer-w8 {
 width: 6px; flex-shrink: 0; 
}.spacer-w16 {
 width: 10px; flex-shrink: 0; 
}/* 期次开奖信息区 */
.issue-section {

  width: 100%;

}.issue-row {

  display: flex;
  align-items: center;
  justify-content: space-between;

}.issue-num {

  font-size: 12px;
  font-weight: 500;
  color: #1F2937;
  font-family: var(--font-cn);

}.issue-num-value {

  font-size: 14px;
  font-weight: 900;
  background: linear-gradient(90deg, rgba(239,68,68,1) 0%, rgba(245,158,11,1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  font-family: var(--font-cn);

}.issue-num-value--dlt {

  background: linear-gradient(90deg, rgba(59,130,246,1) 0%, rgba(99,102,241,1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;

}.date-text {

  font-size: 10px;
  color: #4B5563;
  font-family: var(--font-cn);
  display: flex;
  align-items: center;
  gap: 4px;

}.date-label {

  font-weight: 500;
  color: var(--color-slate-500);

}.date-value {

  font-weight: 700;
  color: #1F2937;
  font-family: var(--font-cn);

}.code-text {

  font-size: 10px;
  color: var(--color-slate-500);
  font-family: var(--font-cn);

}/* 投注信息区 */
.betting-section {

  width: 100%;

}.bet-row {

  display: flex;
  align-items: center;
  justify-content: space-between;

}.bet-type-group,
.multiplier-group {

  display: flex;
  align-items: center;

}.bet-label {

  font-size: 12px;
  font-weight: 500;
  color: #1F2937;
  font-family: var(--font-cn);

}.bet-value {

  font-size: 12px;
  font-weight: 900;
  background: linear-gradient(90deg, rgba(239,68,68,1) 0%, rgba(245,158,11,1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  font-family: var(--font-cn);

}.bet-value--dlt {

  background: linear-gradient(90deg, rgba(59,130,246,1) 0%, rgba(99,102,241,1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;

}/* 投注模式图标 */
.bet-mode-icon {

  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 16px;
  height: 16px;
  font-size: 10px;
  margin-right: 3px;
  border-radius: 50%;
  background: var(--color-emerald-500);
  color: #FFFFFF;
  font-weight: 700;

}.bet-type-group:has(.bet-mode-icon:nth-child(2)) .bet-mode-icon {

  background: var(--color-amber-500);

}.bet-type-group:has(.bet-mode-icon:nth-child(3)) .bet-mode-icon {

  background: var(--color-red-500);

}/* 组合注数行 */
.bet-combo-row {

  margin-top: 2px;
  flex-wrap: wrap;
  gap: 4px 8px;

}.bet-combo-count {

  font-size: 12px;
  font-weight: 700;
  color: var(--color-amber-600);
  font-family: var(--font-cn);

}.bet-combo-total {

  color: var(--color-red-600);

}.bet-combo-separator {

  margin-left: 8px;

}/* 注数超限提示 */
.bet-overlimit-row {

  margin-top: 6px;

}.bet-overlimit-text {

  color: var(--color-red-600);
  font-size: 14px;
  font-weight: 700;

}/* 胆拖模式提示 */
.dantuo-tip {

  display: flex;
  align-items: flex-start;
  gap: 4px;
  margin-top: 4px;
  padding: 5px 8px;
  background: rgba(254, 243, 199, 0.6);
  border-radius: 8px;
  border: 1px solid rgba(253, 230, 138, 0.8);

}.dantuo-tip-icon {

  flex-shrink: 0;
  font-size: 12px;
  line-height: 1.4;

}.dantuo-tip-text {

  flex: 1;
  font-size: 10px;
  line-height: 1.5;
  color: var(--glass-text);
  font-family: var(--font-cn);

}.amount-row {

  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;

}.copy-btn {

  position: relative;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  border: none;
  background: linear-gradient(135deg, rgba(255, 255, 255, 0.62), rgba(255, 255, 255, 0.22));
  backdrop-filter: blur(8px) saturate(180%);
  -webkit-backdrop-filter: blur(8px) saturate(180%);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: all 0.2s ease;
  padding: 0;
  margin-left: 8px;
  box-shadow: inset 0 1px 1px rgba(255, 255, 255, 0.6), inset 0 -1px 1px rgba(255, 255, 255, 0.12), 0 2px 8px rgba(0, 0, 0, 0.12);

}@media (hover: hover) and (pointer: fine) {
  .copy-btn:hover {

  background: linear-gradient(135deg, rgba(255, 255, 255, 0.85), rgba(255, 255, 255, 0.4));
  transform: scale(1.05);

  }
}.copy-btn:active {

  transform: scale(0.95);

}.copy-icon {

  width: 15px;
  height: 15px;
  color: var(--glass-text);

}/* 复制按钮 Tooltip - 显示在上方，与其他组件一致 */
.copy-btn-tooltip {

  position: absolute;
  top: -32px;
  left: 50%;
  transform: translateX(-50%);
  background: rgba(0, 0, 0, 0.75);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  color: #FFFFFF;
  font-size: 14px;
  font-weight: 500;
  padding: 6px 12px;
  border-radius: 8px;
  white-space: nowrap;
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.2s ease, visibility 0.2s ease;
  pointer-events: none;
  font-family: var(--font-cn);

}.copy-btn-tooltip::after {

  content: '';
  position: absolute;
  top: 100%;
  left: 50%;
  transform: translateX(-50%);
  border: 6px solid transparent;
  border-top-color: rgba(0, 0, 0, 0.75);

}@media (hover: hover) and (pointer: fine) {
  .copy-btn:hover .copy-btn-tooltip {

  opacity: 1;
  visibility: visible;

  }
}.amount-text {

  font-size: 14px;
  font-weight: 900;
  background: linear-gradient(90deg, rgba(239,68,68,1) 0%, rgba(245,158,11,1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  font-family: var(--font-cn);

}.amount-text--dlt {

  background: linear-gradient(90deg, rgba(59,130,246,1) 0%, rgba(99,102,241,1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;

}/* 号码展示区 */
.numbers-section {

  width: 100%;
  overflow: visible;

}.note-row {

  display: flex;
  align-items: center;
  justify-content: flex-start; /* 左对齐，避免居中导致溢出 */
  gap: 0;
  margin-bottom: 7px;
  flex-wrap: wrap; /* 允许换行 */
  width: 100%;
  padding: 0;

}.note-row:last-child {

  margin-bottom: 0;

}.red-balls,
.blue-balls {

  display: flex;
  align-items: center;
  flex-wrap: wrap; /* 允许换行 */
  gap: 0;

}.ball {

  width: 22px;
  height: 22px;
  border-radius: 9999px;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;

}.ball--red {

  background: var(--color-red-600);

}.ball--blue {

  background: var(--color-blue-600);

}.ball-text {

  font-size: 10px;
  font-weight: 700;
  color: #FFFFFF;
  font-family: var(--font-cn);
  text-align: center;
  line-height: 1;
  display: flex;
  align-items: center;
  justify-content: center;

}.ball-spacer {

  width: 6px; /* Explicit spacing between balls */
  flex-shrink: 0;

}/* 胆码球样式 */
.ball-banker {

  position: relative;
  border: 3px solid var(--color-amber-500) !important;
  box-shadow: 0 0 8px rgba(245, 158, 11, 0.5), 0 2px 4px rgba(0, 0, 0, 0.15);
  background: linear-gradient(135deg, var(--color-red-600) 0%, #B91C1C 100%);

}/* 拖码球样式 */
.ball-drag {

  position: relative;
  border: 2px dashed #9CA3AF !important;
  box-shadow: 0 0 6px rgba(156, 163, 175, 0.4);
  opacity: 0.9;

}/* 胆拖标签 */
.ball-tag {

  position: absolute;
  top: 0;
  right: 0;
  font-size: 7px;
  font-weight: 900;
  padding: 0px 2px;
  border-radius: 3px;
  line-height: 1.2;
  color: #FFFFFF;
  font-family: var(--font-cn);
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.3);
  z-index: 1;

}.ball-tag--banker {

  background: var(--color-amber-500);

}.ball-tag--drag {

  background: var(--color-slate-500);

}.note-separator {

  font-size: 14px;
  font-weight: 700;
  color: #1F2937;
  font-family: var(--font-cn);
  margin: 0 6px; /* Explicit spacing around separator */
  flex-shrink: 0;

}.spacer-w8 {

  width: 10px; /* Explicit spacing between groups */
  flex-shrink: 0;

}/* 公益销售信息区 */
.public-info {

  width: 100%;

}.charity-text {

  font-size: 11px;
  background: linear-gradient(90deg, rgba(239,68,68,1) 0%, rgba(245,158,11,1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;
  font-family: var(--font-cn);
  font-weight: 900;
  display: flex;
  align-items: center;
  gap: 4px;

}.charity-text * {

  background: inherit;
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;

}.charity-label {

  font-weight: 900;

}.charity-amount {

  font-weight: 900;

}.charity-text--dlt {

  background: linear-gradient(90deg, rgba(59,130,246,1) 0%, rgba(99,102,241,1) 100%);
  -webkit-background-clip: text;
  background-clip: text;
  color: transparent;
  -webkit-text-fill-color: transparent;

}.station-text,
.time-text {

  font-size: 10px;
  color: var(--color-slate-500);
  font-family: var(--font-cn);

}.station-row {

  display: flex;
  align-items: center;
  justify-content: space-between;
  width: 100%;

}/* 底部防伪区 */
.barcode-section {

  width: 100%;

}.barcode-visual {

  height: 24px;
  width: 100%;

}.barcode-svg {

  width: 100%;
  height: 24px;
  display: block;

}.barcode-text {

  font-size: 10px;
  color: var(--color-slate-500);
  font-family: var(--font-cn);
  letter-spacing: 1px;
  margin-top: 4px;
  text-align: center;
  width: 100%;

}
</style>
