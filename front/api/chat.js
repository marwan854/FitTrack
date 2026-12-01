const { GoogleGenAI } = require("@google/genai");

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY
});

module.exports = async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  if (!process.env.GEMINI_API_KEY) {
    return res.status(500).json({ error: "GEMINI_API_KEY is missing" });
  }

  try {
    const {
      question = "",
      coach = "المدرب العام",
      imageData,
      history = []
    } = req.body || {};

    if (!question && !imageData) {
      return res.status(400).json({
        error: "اكتب سؤالك أو اختر صورة"
      });
    }

    const parts = [{
      text: `أنت ${coach} في FitTrack PRO.

أنت مدرب شخصي ومساعد صحي داخل تطبيق FitTrack PRO.
أجب دائمًا باللغة العربية الطبيعية الواضحة وبأسلوب بسيط ومباشر.
ممنوع عرض أو كتابة أكواد برمجية.
إذا سأل المستخدم عن البرمجة، اشرح بالكلام البسيط دون كتابة كود.
اجعل الإجابة مختصرة من 3 إلى 5 سطور إلا إذا طلب شرحًا مفصلًا.
لا تخترع معلومات، وإذا لم تعرف الإجابة فقل ذلك بوضوح.
إذا أرسل المستخدم صورة، افهم محتواها واستخدمه في الإجابة.

سؤال المستخدم:
${question || "حلل الصورة المرفقة واشرح ما يظهر فيها."}`
    }];

    if (imageData) {
      const match = imageData.match(
        /^data:(image\/(?:jpeg|png|webp|heic|heif));base64,(.+)$/
      );

      if (!match) {
        return res.status(400).json({
          error: "صيغة الصورة غير مدعومة"
        });
      }

      parts.push({
        inlineData: {
          mimeType: match[1],
          data: match[2]
        }
      });
    }

    const safeHistory = Array.isArray(history)
      ? history.slice(-10).filter(message =>
          ["user", "model"].includes(message.role) &&
          Array.isArray(message.parts)
        )
      : [];

    const stream = await ai.models.generateContentStream({
      model: "gemini-3.5-flash-lite",
      contents: [
        ...safeHistory,
        { role: "user", parts }
      ]
    });

    res.setHeader("Content-Type", "text/plain; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");

    for await (const chunk of stream) {
      if (typeof chunk.text === "string" && chunk.text) {
        res.write(chunk.text);
      }
    }

    return res.end();

  } catch (error) {
    console.error("FitTrack Chat Error:", error);

    if (res.headersSent) {
      return res.end();
    }

    return res.status(500).json({
      error: "تعذر الاتصال بالمدرب الشخصي. حاول مرة أخرى."
    });
  }
};
