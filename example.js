// Example guide shown on first open (a hand-written sample, marked as such in the page).
// Paper: "Attention Is All You Need", Vaswani et al., NeurIPS 2017 (arXiv 1706.03762).
const EXAMPLE = {
  id: "example",
  example: true,
  created: "2026-12-21",
  source: { name: "Attention Is All You Need (sample)", words: 6100, truncated: false },
  overview: {
    title: "Attention Is All You Need",
    authors: "Vaswani, Shazeer, Parmar, Uszkoreit, Jones, Gomez, Kaiser, Polosukhin",
    year: "2017",
    venue: "NeurIPS 2017",
    category: "New model architecture for sequence-to-sequence tasks, evaluated on machine translation and parsing.",
    gist: "The Transformer drops recurrence and convolution entirely and builds an encoder-decoder purely from attention, reaching state-of-the-art translation quality while training far faster.",
    eli12: "Older translation models read a sentence one word at a time, like reading through a straw. The Transformer lets every word look at every other word at once and decide which ones matter, so it learns faster and understands long sentences better.",
    problem: "Recurrent sequence models process tokens one after another, so training cannot be parallelised within a sequence and long-range dependencies are hard to learn.",
    why_it_matters: "Faster, more parallel training at higher quality made much larger models practical; this architecture became the basis of modern language models.",
    gap: "Earlier models used attention only as an add-on to RNNs, or used convolutions where the path between distant positions still grows with distance ($O(n/k)$ or $O(\\log_k n)$ layers).",
    contributions: [
      "The Transformer: an encoder-decoder built only from stacked self-attention and point-wise feed-forward layers.",
      "Scaled dot-product attention and multi-head attention as the core building blocks.",
      "Sinusoidal positional encodings to inject word order without recurrence.",
      "New state of the art on WMT 2014 English-German (28.4 BLEU) and English-French (41.8 BLEU) at a fraction of prior training cost.",
      "Evidence that the architecture generalises: strong English constituency parsing results."
    ],
    approach_steps: [
      "Embed each token and add a positional encoding so order is known.",
      "Encoder: 6 identical layers of multi-head self-attention plus a feed-forward network, each wrapped in a residual connection and layer norm.",
      "Decoder: 6 layers with masked self-attention (cannot see future tokens), attention over the encoder output, and a feed-forward network.",
      "A linear layer and softmax turn the decoder output into next-token probabilities."
    ],
    assumptions: [
      "Enough parallel hardware (GPUs) to exploit the non-sequential computation.",
      "Sequence length $n$ smaller than representation size $d$, which is where self-attention is cheaper than recurrence.",
      "Large parallel corpora (4.5M sentence pairs for En-De, 36M for En-Fr)."
    ],
    prequestions: [
      { q: "If nothing is recurrent, how does the model know the order of words?", a: "Sinusoidal positional encodings are added to the input embeddings.", where: "Positional encoding" },
      { q: "Why divide the attention scores by $\\sqrt{d_k}$?", a: "Large dot products push softmax into regions with tiny gradients; scaling keeps their variance near 1.", where: "Scaled dot-product attention" },
      { q: "What does having 8 heads buy over 1 big attention?", a: "Each head attends in a different learned subspace, so the model can track several kinds of relationship at once; one head was 0.9 BLEU worse.", where: "Multi-head attention" },
      { q: "Why is self-attention better than an RNN for long-range dependencies?", a: "Any two positions are connected in a constant number of steps, $O(1)$, instead of $O(n)$.", where: "Why self-attention" }
    ],
    glossary: [
      { term: "Sequence transduction", plain: "Turning one sequence into another, like a sentence into its translation.", analogy: "A simultaneous interpreter turning speech in one language into another.", formal: "Map $(x_1..x_n)$ to $(y_1..y_m)$.", needs: [] },
      { term: "Encoder-decoder", plain: "One network reads the input into vectors; a second writes the output from them.", analogy: "A reader who takes notes, and a writer who works only from those notes.", formal: "Encoder maps $x$ to $z=(z_1..z_n)$; decoder generates $y$ one token at a time from $z$.", needs: ["Sequence transduction"] },
      { term: "Auto-regressive", plain: "Each new output token is produced using the tokens already produced.", analogy: "Writing a sentence where each word depends on the words you have already written.", formal: "$p(y)=\\prod_t p(y_t\\mid y_{<t}, z)$", needs: ["Encoder-decoder"] },
      { term: "Attention", plain: "A weighted average where the weights say how relevant each item is to the current one.", analogy: "Scanning a page and lingering on the lines that answer your question.", formal: "Output $=\\sum_i w_i v_i$ with $w=\\mathrm{softmax}(\\text{scores})$.", needs: [] },
      { term: "Query, key, value", plain: "The query is what you are looking for, keys are labels to match against, values are the content returned.", analogy: "A library search: your search terms (query) match book titles (keys) and you get the books (values).", formal: "$Q, K, V$ are linear projections of the input.", needs: ["Attention"] },
      { term: "Self-attention", plain: "Attention where a sequence attends to itself, so every position looks at every other position.", analogy: "Everyone in a meeting listening to everyone else before speaking.", formal: "$Q, K, V$ all come from the same sequence.", needs: ["Query, key, value"] },
      { term: "Multi-head attention", plain: "Several attention operations run in parallel on different projections, then combined.", analogy: "A panel of specialists each reading for something different.", formal: "$\\mathrm{Concat}(\\text{head}_1..\\text{head}_h)W^O$", needs: ["Self-attention"] },
      { term: "Positional encoding", plain: "A vector added to each embedding that tells the model the token's position.", analogy: "Page numbers stamped on shuffled pages.", formal: "$PE_{(pos,2i)}=\\sin(pos/10000^{2i/d_{model}})$", needs: ["Self-attention"] },
      { term: "Residual connection + layer norm", plain: "Each sub-layer adds its output back to its input, then normalises, which keeps deep stacks trainable.", analogy: "Editing a draft with tracked changes instead of rewriting it from scratch.", formal: "$\\mathrm{LayerNorm}(x+\\mathrm{Sublayer}(x))$", needs: [] },
      { term: "BLEU", plain: "A translation score from 0 to 100 measuring overlap with human reference translations.", analogy: "Grading an answer by how many phrases match the answer key.", formal: "Geometric mean of n-gram precisions times a brevity penalty.", needs: [] },
      { term: "Label smoothing", plain: "Training targets are softened so the model is not pushed to 100% confidence.", analogy: "Telling a student 'mostly right' rather than 'perfect' to keep them open-minded.", formal: "$\\epsilon_{ls}=0.1$ of probability mass spread over other tokens.", needs: [] }
    ],
    map: {
      center: "Transformer: attention only",
      branches: [
        { label: "Problem", children: [
          { label: "RNNs are sequential", detail: "Hidden state $h_t$ depends on $h_{t-1}$, which blocks parallel training within a sequence." },
          { label: "Long paths between words", detail: "Signals between distant positions travel $O(n)$ steps in an RNN." }
        ]},
        { label: "Core mechanism", children: [
          { label: "Scaled dot-product attention", detail: "$\\mathrm{softmax}(QK^T/\\sqrt{d_k})V$" },
          { label: "Multi-head attention", detail: "$h=8$ heads, $d_k=d_v=64$, outputs concatenated and projected." },
          { label: "Positional encoding", detail: "Sinusoids of different frequencies added to embeddings." }
        ]},
        { label: "Architecture", children: [
          { label: "Encoder: 6 layers", detail: "Self-attention + feed-forward, residual + layer norm around each." },
          { label: "Decoder: 6 layers", detail: "Masked self-attention, encoder-decoder attention, feed-forward." },
          { label: "Feed-forward 512-2048-512", detail: "Two linear layers with ReLU, applied to each position." }
        ]},
        { label: "Training", children: [
          { label: "Adam + warmup", detail: "Learning rate rises for 4000 steps then decays with $step^{-0.5}$." },
          { label: "Regularisation", detail: "Dropout 0.1 and label smoothing 0.1." },
          { label: "8 P100 GPUs", detail: "Base: 12 hours. Big: 3.5 days." }
        ]},
        { label: "Results", children: [
          { label: "En-De 28.4 BLEU", detail: "Beats previous best, including ensembles, by over 2 BLEU." },
          { label: "En-Fr 41.8 BLEU", detail: "New single-model state of the art at under 1/4 of the prior best model's training cost." },
          { label: "Parsing 91.3 F1", detail: "WSJ-only training; 92.7 semi-supervised." }
        ]},
        { label: "Why it works", children: [
          { label: "O(1) path length", detail: "Any two positions interact directly in one layer." },
          { label: "Parallel computation", detail: "$O(1)$ sequential operations per layer vs $O(n)$ for RNNs." }
        ]}
      ]
    },
    links: [
      { from: "Positional encoding", rel: "replaces the order information RNNs gave", to: "RNNs are sequential" },
      { from: "Multi-head attention", rel: "is the main sub-layer of", to: "Encoder: 6 layers" },
      { from: "O(1) path length", rel: "solves", to: "Long paths between words" },
      { from: "Parallel computation", rel: "enables", to: "8 P100 GPUs" },
      { from: "Regularisation", rel: "is needed to reach", to: "En-De 28.4 BLEU" }
    ]
  },
  walk: {
    segments: [
      { title: "Why get rid of recurrence", where: "§1-2", big_idea: "Recurrence forces one-token-at-a-time computation; attention can relate all tokens at once.",
        explain: "RNNs compute a hidden state per position from the previous one. That chain cannot be parallelised inside a training example, which hurts at long sequence lengths. Attention already helped RNNs model long-range dependencies; the paper asks whether attention alone is enough.",
        technical: [ { kind: "definition", text: "RNN state: $h_t = f(h_{t-1}, x_t)$, so computing $h_n$ needs $n$ sequential steps." } ],
        why: "If every pair of positions can interact directly, both the parallelism problem and the long-path problem disappear together.",
        analogy: "A bucket brigade passes water hand to hand; attention is everyone drinking from the same tap.",
        check: { q: "What two weaknesses of RNNs does the paper target?", a: "Sequential computation that blocks parallel training, and long signal paths between distant positions." } },
      { title: "Scaled dot-product attention", where: "§3.2.1", big_idea: "Score every key against a query with a dot product, scale, softmax, and average the values.",
        explain: "Queries and keys have dimension $d_k$, values $d_v$. All queries are processed at once as matrices, so the whole operation is a pair of matrix multiplications.",
        technical: [
          { kind: "equation", text: "Attention", latex: "\\mathrm{Attention}(Q,K,V)=\\mathrm{softmax}\\left(\\frac{QK^T}{\\sqrt{d_k}}\\right)V" },
          { kind: "design", text: "Chosen over additive attention because it is faster and more space-efficient using optimised matrix multiplication." }
        ],
        why: "If $q$ and $k$ have independent components with mean 0 and variance 1, $q\\cdot k$ has variance $d_k$. Large values saturate the softmax and give tiny gradients, so dividing by $\\sqrt{d_k}$ restores unit variance.",
        analogy: "Turning down the volume before it hits the speaker's distortion limit.",
        check: { q: "What goes wrong without the $1/\\sqrt{d_k}$ factor for large $d_k$?", a: "Dot products grow large, softmax becomes nearly one-hot, and gradients become extremely small." } },
      { title: "Multi-head attention", where: "§3.2.2", big_idea: "Run 8 smaller attentions in parallel on different learned projections, then combine them.",
        explain: "Instead of one attention with $d_{model}=512$-dimensional keys, the model projects into $h=8$ heads of 64 dimensions each. Total cost is similar to single-head attention at full size.",
        technical: [
          { kind: "equation", text: "Multi-head", latex: "\\mathrm{MultiHead}(Q,K,V)=\\mathrm{Concat}(\\text{head}_1,\\dots,\\text{head}_h)W^O,\\quad \\text{head}_i=\\mathrm{Attention}(QW_i^Q,KW_i^K,VW_i^V)" },
          { kind: "number", text: "$h=8$, $d_k=d_v=d_{model}/h=64$." }
        ],
        why: "A single head averages everything into one weighting; several heads can attend to different kinds of relationships (e.g. syntax and reference) at different positions at once.",
        analogy: "Several highlighters, each colour marking a different kind of clue.",
        check: { q: "With $d_{model}=512$ and 8 heads, what is $d_k$ per head?", a: "64." } },
      { title: "Three uses of attention", where: "§3.2.3", big_idea: "The same block is used for encoder self-attention, masked decoder self-attention, and decoder-to-encoder attention.",
        explain: "Encoder layers attend over all input positions. Decoder self-attention is masked so position $i$ can only see positions before it, preserving auto-regression. Encoder-decoder attention takes queries from the decoder and keys and values from the encoder output.",
        technical: [ { kind: "design", text: "Masking sets illegal connections to $-\\infty$ before the softmax." } ],
        why: "Masking keeps training identical to generation, where future tokens do not exist yet.",
        analogy: "Doing a crossword where you may look at all the clues (encoder) but may not peek at answers you have not written yet (decoder).",
        check: { q: "Where do the queries and keys come from in encoder-decoder attention?", a: "Queries from the previous decoder layer; keys and values from the encoder output." } },
      { title: "Encoder and decoder stacks", where: "§3.1, §3.3", big_idea: "Six identical layers each side; every sub-layer is wrapped in a residual connection and layer norm.",
        explain: "Each encoder layer has self-attention then a position-wise feed-forward network. Each decoder layer adds encoder-decoder attention in between. All sub-layers output dimension 512 so residuals can be added.",
        technical: [
          { kind: "equation", text: "Sub-layer wrapper", latex: "\\mathrm{LayerNorm}(x+\\mathrm{Sublayer}(x))" },
          { kind: "equation", text: "Feed-forward network", latex: "\\mathrm{FFN}(x)=\\max(0,xW_1+b_1)W_2+b_2" },
          { kind: "number", text: "$N=6$, $d_{model}=512$, inner FFN size $d_{ff}=2048$." },
          { kind: "design", text: "Input and output embeddings share weights with the pre-softmax linear layer; embeddings are multiplied by $\\sqrt{d_{model}}$." }
        ],
        why: "Residuals plus normalisation keep gradients healthy through a deep stack; the feed-forward layer adds per-position non-linear processing that attention alone lacks.",
        analogy: "An assembly line of identical stations, each refining the product a little.",
        check: { q: "What is the inner dimension of the feed-forward network?", a: "2048." } },
      { title: "Positional encoding", where: "§3.5", big_idea: "Add fixed sinusoids to embeddings so the model knows token order.",
        explain: "Each dimension is a sinusoid with a different wavelength, from $2\\pi$ to $10000\\cdot2\\pi$. Relative offsets become linear functions of the encodings, which should make relative positions easy to attend to.",
        technical: [
          { kind: "equation", text: "Sinusoidal encoding", latex: "PE_{(pos,2i)}=\\sin\\!\\left(pos/10000^{2i/d_{model}}\\right),\\quad PE_{(pos,2i+1)}=\\cos\\!\\left(pos/10000^{2i/d_{model}}\\right)" },
          { kind: "number", text: "Learned positional embeddings gave nearly identical results; sinusoids chosen as they may extrapolate to longer sequences." }
        ],
        why: "Attention itself is order-blind (it treats input as a set), so order must be injected into the inputs.",
        analogy: "Clock hands moving at different speeds: together they pin down an exact time.",
        check: { q: "Why does the Transformer need positional encodings at all?", a: "Self-attention is permutation-invariant; without them word order is lost." } },
      { title: "Why self-attention: the comparison", where: "§4, Table 1", big_idea: "Self-attention wins on parallelism and path length, and is cheaper per layer when $n<d$.",
        explain: "The paper compares layer types on per-layer complexity, minimum sequential operations, and maximum path length between any two positions.",
        technical: [
          { kind: "number", text: "Self-attention: complexity $O(n^2 d)$, sequential ops $O(1)$, max path $O(1)$." },
          { kind: "number", text: "Recurrent: $O(n d^2)$, $O(n)$, $O(n)$." },
          { kind: "number", text: "Convolutional: $O(k n d^2)$, $O(1)$, $O(\\log_k n)$." }
        ],
        why: "Short paths make long-range dependencies easier to learn; constant sequential ops make training parallel.",
        analogy: "A direct flight versus a chain of connecting flights.",
        check: { q: "When is self-attention cheaper per layer than recurrence?", a: "When sequence length $n$ is smaller than representation dimension $d$, typical for sentence-level models." } },
      { title: "Training recipe", where: "§5", big_idea: "Adam with warmup, dropout and label smoothing on 8 GPUs; base model trains in 12 hours.",
        explain: "Batches hold about 25,000 source and 25,000 target tokens. The learning rate increases linearly for the warmup steps, then decays with the inverse square root of the step.",
        technical: [
          { kind: "equation", text: "Learning-rate schedule", latex: "lrate=d_{model}^{-0.5}\\cdot\\min(step^{-0.5},\\ step\\cdot warmup\\_steps^{-1.5})" },
          { kind: "number", text: "Adam $\\beta_1=0.9$, $\\beta_2=0.98$, $\\epsilon=10^{-9}$; $warmup\\_steps=4000$." },
          { kind: "number", text: "Dropout $P_{drop}=0.1$; label smoothing $\\epsilon_{ls}=0.1$ (hurts perplexity, improves BLEU)." },
          { kind: "number", text: "Base: 100k steps, 0.4 s/step, 12 h. Big: 300k steps, 1.0 s/step, 3.5 days. 8 NVIDIA P100 GPUs." }
        ],
        why: "Warmup prevents unstable early updates; label smoothing trades confidence for better generalisation.",
        analogy: "Easing a new engine up to speed before running it at full load.",
        check: { q: "Label smoothing made perplexity worse. Why keep it?", a: "It improved accuracy and BLEU score." } }
    ],
    results: [
      { setting: "WMT14 English-German", metric: "BLEU", value: "28.4", baseline: "Previous best incl. ensembles ~26.4", takeaway: "Over 2 BLEU better than any previous model or ensemble." },
      { setting: "WMT14 English-French", metric: "BLEU", value: "41.8", baseline: "Prior best single models ~41", takeaway: "New single-model state of the art at under 1/4 of the training cost." },
      { setting: "WSJ constituency parsing", metric: "F1", value: "91.3", baseline: "Strong RNN grammar baselines", takeaway: "Works beyond translation with little task-specific tuning; 92.7 F1 semi-supervised." }
    ],
    ablations: [
      { change: "Single attention head instead of 8", effect: "0.9 BLEU worse; too many heads also hurts." },
      { change: "Smaller key size $d_k$", effect: "Quality drops, suggesting compatibility is not trivial to compute." },
      { change: "Bigger model", effect: "Better results." },
      { change: "Removing dropout", effect: "Worse: dropout is important to avoid over-fitting." },
      { change: "Learned instead of sinusoidal positions", effect: "Nearly identical results." }
    ],
    limitations: [
      "Self-attention cost grows as $O(n^2)$ with sequence length; the authors suggest restricting attention to a neighbourhood for very long inputs.",
      "Decoding remains sequential (auto-regressive); making generation less sequential is left as future work.",
      "Evaluated on text only; images, audio and video are named as future directions."
    ],
    ledger: [
      { item: "Layers (encoder / decoder)", value: "6 / 6", where: "§3.1" },
      { item: "d_model", value: "512 (base), 1024 (big)", where: "§3.1, Table 3" },
      { item: "d_ff", value: "2048 (base), 4096 (big)", where: "§3.3" },
      { item: "Heads h", value: "8 (base), 16 (big)", where: "§3.2.2" },
      { item: "d_k = d_v", value: "64", where: "§3.2.2" },
      { item: "Parameters", value: "65M (base), 213M (big)", where: "Table 3" },
      { item: "Dropout", value: "0.1 (base); 0.3 big En-De", where: "§5.4, §6.1" },
      { item: "Label smoothing", value: "0.1", where: "§5.4" },
      { item: "Adam betas, epsilon", value: "0.9, 0.98, 1e-9", where: "§5.3" },
      { item: "Warmup steps", value: "4000", where: "§5.3" },
      { item: "Batch size", value: "~25k source + ~25k target tokens", where: "§5.1" },
      { item: "Datasets", value: "WMT14 En-De 4.5M pairs; En-Fr 36M sentences", where: "§5.1" },
      { item: "Vocabulary", value: "~37k shared BPE (En-De); 32k word-piece (En-Fr)", where: "§5.1" },
      { item: "Hardware / time", value: "8 P100; base 12 h, big 3.5 days", where: "§5.2" },
      { item: "Decoding", value: "Beam 4, length penalty 0.6", where: "§6.1" },
      { item: "Checkpoint averaging", value: "Last 5 (base), last 20 (big)", where: "§6.1" }
    ],
    trimmed: "Repeated motivation from the introduction and background, and the restated model description in the conclusion, were merged into single segments."
  },
  cons: {
    key_points: [
      "The Transformer is an encoder-decoder with no recurrence or convolution: only attention and feed-forward layers.",
      "Scaled dot-product attention is $\\mathrm{softmax}(QK^T/\\sqrt{d_k})V$; the scale keeps softmax gradients healthy.",
      "Multi-head attention uses 8 heads of 64 dimensions so different heads capture different relationships.",
      "The decoder masks future positions so training matches step-by-step generation.",
      "Sinusoidal positional encodings supply word order because attention is order-blind.",
      "Each of the 6 encoder and 6 decoder layers wraps its sub-layers in residual connections and layer norm; FFN is 512-2048-512.",
      "Self-attention has $O(1)$ sequential operations and $O(1)$ path length versus $O(n)$ for RNNs, and costs $O(n^2 d)$ per layer.",
      "Training uses Adam with 4000 warmup steps, dropout 0.1 and label smoothing 0.1 on 8 P100 GPUs.",
      "Results: 28.4 BLEU En-De and 41.8 BLEU En-Fr, new state of the art at much lower training cost.",
      "Ablations: 1 head is 0.9 BLEU worse; smaller $d_k$ hurts; learned positions perform about the same as sinusoids."
    ],
    quiz: [
      { q: "What replaces recurrence for modelling word order?", options: ["Convolutions", "Positional encodings", "Beam search", "Layer normalisation"], answer: 1, why: "Sinusoidal positional encodings are added to the embeddings.", level: "remember" },
      { q: "Why scale dot products by $1/\\sqrt{d_k}$?", options: ["To save memory", "To keep softmax out of its tiny-gradient region", "To normalise sequence length", "To make heads independent"], answer: 1, why: "Dot-product variance grows with $d_k$; scaling restores unit variance.", level: "understand" },
      { q: "A model must handle 50,000-token documents. Which part of the Transformer becomes the bottleneck?", options: ["Feed-forward layers", "Self-attention, at $O(n^2)$", "Positional encodings", "Label smoothing"], answer: 1, why: "Self-attention cost grows quadratically in sequence length.", level: "apply" },
      { q: "Which ablation shows that heads matter?", options: ["Removing dropout", "Single-head attention is 0.9 BLEU worse", "Learned positional embeddings", "Bigger model"], answer: 1, why: "Table 3 row A.", level: "analyze" },
      { q: "In encoder-decoder attention, keys and values come from:", options: ["The decoder's previous layer", "The encoder output", "The positional encodings", "The target embeddings"], answer: 1, why: "Queries come from the decoder, keys and values from the encoder.", level: "remember" },
      { q: "Why is the decoder's self-attention masked?", options: ["To reduce compute", "To prevent attending to future tokens", "To regularise", "To share weights"], answer: 1, why: "It keeps generation auto-regressive.", level: "understand" }
    ],
    flashcards: [
      { front: "Scaled dot-product attention formula", back: "$\\mathrm{softmax}(QK^T/\\sqrt{d_k})V$" },
      { front: "Base Transformer sizes", back: "$N=6$, $d_{model}=512$, $d_{ff}=2048$, $h=8$, $d_k=d_v=64$, 65M parameters" },
      { front: "Max path length: self-attention vs RNN", back: "$O(1)$ vs $O(n)$" },
      { front: "Per-layer complexity of self-attention", back: "$O(n^2 d)$" },
      { front: "Learning-rate schedule", back: "$d_{model}^{-0.5}\\min(step^{-0.5}, step\\cdot 4000^{-1.5})$" },
      { front: "Regularisation used", back: "Residual dropout 0.1 and label smoothing 0.1" },
      { front: "WMT14 En-De / En-Fr BLEU", back: "28.4 / 41.8 (big model)" },
      { front: "Sub-layer wrapper", back: "$\\mathrm{LayerNorm}(x+\\mathrm{Sublayer}(x))$" },
      { front: "Why multi-head?", back: "Different heads attend to different representation subspaces and positions at once." },
      { front: "Positional encoding (even dims)", back: "$\\sin(pos/10000^{2i/d_{model}})$" }
    ],
    explain_back: "Without looking, explain how one encoder layer turns a sentence of word vectors into new vectors, naming each step and why it is there.",
    connections: [
      "Same encoder-decoder shape as earlier RNN translation models; only the internals changed.",
      "Attention here generalises the alignment attention that RNN translation models already used.",
      "Residual connections come from ResNets; layer norm from earlier normalisation work."
    ],
    open_questions: [
      "How could attention be made cheaper than $O(n^2)$ for long inputs?",
      "Can generation be made less sequential?"
    ]
  },
  prog: {}
};
