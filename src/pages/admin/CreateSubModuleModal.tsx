import React, { useState, useEffect } from 'react';
import { X, FileText, Mic, Video, Sparkles, Eye, Check, Presentation, Upload } from 'lucide-react';
import { generateModuleContent, generateQuiz } from '../../lib/openai';
import { textToSpeech } from '../../lib/elevenlabs';
import { supabase } from '../../lib/supabase';

interface CreateSubModuleModalProps {
  moduleId: string;
  orderIndex: number;
  onClose: () => void;
  onSuccess: () => void;
}

export function CreateSubModuleModal({ moduleId, orderIndex, onClose, onSuccess }: CreateSubModuleModalProps) {
  const [step, setStep] = useState<'type' | 'content' | 'preview'>('type');
  const [type, setType] = useState<'manual' | 'audio' | 'video' | 'ai_generated'>('manual');
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [aiPrompt, setAiPrompt] = useState('');
  const [loading, setLoading] = useState(false);
  const [generatedContent, setGeneratedContent] = useState('');
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [pptUrl, setPptUrl] = useState<string | null>(null);
  const [generatingPpt, setGeneratingPpt] = useState(false);
  const [savedSubModuleId, setSavedSubModuleId] = useState<string | null>(null);
  const [pptPolling, setPptPolling] = useState(false);
  const [quizGenerated, setQuizGenerated] = useState(false);
  const [quizQuestionCount, setQuizQuestionCount] = useState(0);
  const [pdfFile, setPdfFile] = useState<File | null>(null);
  const [pdfUrl, setPdfUrl] = useState<string | null>(null);
  const [uploadingPdf, setUploadingPdf] = useState(false);

  useEffect(() => {
    if (!pptPolling || !savedSubModuleId) return;

    const pollInterval = setInterval(async () => {
      try {
        const { data, error } = await supabase
          .from('sub_modules')
          .select('ppt_url')
          .eq('id', savedSubModuleId)
          .maybeSingle();

        if (error) {
          console.error('Error polling for PPT:', error);
          return;
        }

        if (data?.ppt_url) {
          setPptUrl(data.ppt_url);
          setPptPolling(false);
          setGeneratingPpt(false);
          clearInterval(pollInterval);
        }
      } catch (error) {
        console.error('Error polling for PPT:', error);
      }
    }, 5000);

    return () => clearInterval(pollInterval);
  }, [pptPolling, savedSubModuleId]);

  const handleTypeSelect = (selectedType: typeof type) => {
    setType(selectedType);
    setStep('content');
  };

  const extractPdfText = async (file: File): Promise<string> => {
    return new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = async (e) => {
        try {
          const typedArray = new Uint8Array(e.target?.result as ArrayBuffer);
          const pdfjsLib = (window as any).pdfjsLib;

          if (!pdfjsLib) {
            console.warn('PDF.js not loaded, using filename as fallback');
            resolve(`[PDF File: ${file.name}]\n\nThis is a PDF document. Please ensure students can access the PDF file directly.`);
            return;
          }

          const pdf = await pdfjsLib.getDocument({ data: typedArray }).promise;
          let fullText = '';

          for (let i = 1; i <= pdf.numPages; i++) {
            const page = await pdf.getPage(i);
            const textContent = await page.getTextContent();
            const pageText = textContent.items.map((item: any) => item.str).join(' ');
            fullText += pageText + '\n\n';
          }

          resolve(fullText.trim() || `[PDF File: ${file.name}]\n\nContent extracted from PDF.`);
        } catch (error) {
          console.error('Error extracting PDF text:', error);
          resolve(`[PDF File: ${file.name}]\n\nThis is a PDF document.`);
        }
      };
      reader.onerror = () => resolve(`[PDF File: ${file.name}]\n\nError reading PDF.`);
      reader.readAsArrayBuffer(file);
    });
  };

  const uploadPdf = async (subModuleId: string) => {
    if (!pdfFile) return '';

    try {
      const fileExt = pdfFile.name.split('.').pop();
      const fileName = `${subModuleId}-${Date.now()}.${fileExt}`;
      const filePath = `${fileName}`;

      const { error: uploadError } = await supabase.storage
        .from('lesson-pdfs')
        .upload(filePath, pdfFile, {
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) throw uploadError;

      const { data: { publicUrl } } = supabase.storage
        .from('lesson-pdfs')
        .getPublicUrl(filePath);

      const { error: updateError } = await supabase
        .from('sub_modules')
        .update({
          pdf_url: publicUrl,
          pdf_file_name: pdfFile.name,
          pdf_uploaded_at: new Date().toISOString()
        })
        .eq('id', subModuleId);

      if (updateError) throw updateError;

      console.log('PDF uploaded successfully');
      return publicUrl;
    } catch (error) {
      console.error('Error uploading PDF:', error);
      return '';
    }
  };

  const handleSaveManual = async () => {
    try {
      const adminToken = localStorage.getItem('admin_token');
      if (!adminToken) throw new Error('No admin token found');

      let contentToSave = content;
      if (pdfFile) {
        const pdfText = await extractPdfText(pdfFile);
        contentToSave = content ? `${content}\n\n${pdfText}` : pdfText;
      }

      console.log('Saving manual sub-module...');
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-sub-modules`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
            'X-Admin-Token': adminToken,
          },
          body: JSON.stringify({
            module_id: moduleId,
            title,
            type: 'manual',
            content: contentToSave,
            order_index: orderIndex,
          }),
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Failed to create sub-module');

      console.log('Sub-module created successfully:', data);
      const subModuleId = data.sub_module.id;

      if (pdfFile) {
        await uploadPdf(subModuleId);
      }

      await generateSubModuleQuiz(subModuleId);

      alert('Manual lesson created successfully!');
      onSuccess();
      onClose();
    } catch (error) {
      console.error('Error saving manual lesson:', error);
      throw error;
    }
  };

  const handleGenerate = async () => {
    if (!title.trim()) {
      alert('Please enter a title');
      return;
    }

    if (type === 'ai_generated' && !aiPrompt.trim()) {
      alert('Please enter an AI prompt');
      return;
    }

    if (type === 'manual' && !content.trim() && !pdfFile) {
      alert('Please enter content or upload a PDF');
      return;
    }

    if (type === 'video' && !content.trim()) {
      alert('Please enter a video URL');
      return;
    }

    if (type === 'audio' && !content.trim()) {
      alert('Please enter text to convert to audio');
      return;
    }

    setLoading(true);
    try {
      if (type === 'manual') {
        await handleSaveManual();
      } else if (type === 'ai_generated' && aiPrompt) {
        console.log('Generating AI content...');
        const generated = await generateModuleContent(aiPrompt);
        console.log('AI content generated');
        setGeneratedContent(generated);
        setStep('preview');
      } else if (type === 'audio' && content) {
        console.log('Converting text to speech...');
        const audio = await textToSpeech(content);
        console.log('Audio generated successfully');
        setAudioUrl(audio);
        setGeneratedContent(content);
        setStep('preview');
      } else {
        setGeneratedContent(content);
        setStep('preview');
      }
    } catch (error) {
      console.error('Error generating content:', error);
      alert(`Failed to generate: ${error.message || 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    setLoading(true);
    try {
      const adminToken = localStorage.getItem('admin_token');

      if (!adminToken) {
        throw new Error('No admin token found');
      }

      console.log('Saving sub-module via edge function...');
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-sub-modules`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
            'X-Admin-Token': adminToken,
          },
          body: JSON.stringify({
            module_id: moduleId,
            title,
            type,
            content: generatedContent,
            audio_url: audioUrl,
            video_url: type === 'video' ? content : null,
            order_index: orderIndex,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to create sub-module');
      }

      console.log('Sub-module created successfully:', data);
      setSavedSubModuleId(data.sub_module.id);

      await generateSubModuleQuiz(data.sub_module.id);
    } catch (error) {
      console.error('Error saving sub-module:', error);
      alert(`Failed to save sub-module: ${error.message || 'Unknown error'}`);
    } finally {
      setLoading(false);
    }
  };

  const generateSubModuleQuiz = async (subModuleId: string) => {
    try {
      console.log('Generating quiz for sub-module:', subModuleId);
      const quizQuestions = await generateQuiz(generatedContent);

      if (!Array.isArray(quizQuestions) || quizQuestions.length === 0) {
        throw new Error('Invalid quiz format or empty quiz returned');
      }

      const adminToken = localStorage.getItem('admin_token');
      if (!adminToken) {
        throw new Error('No admin token found');
      }

      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/admin-sub-modules`,
        {
          method: 'PUT',
          headers: {
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
            'X-Admin-Token': adminToken,
          },
          body: JSON.stringify({
            action: 'save_quiz',
            subModuleId: subModuleId,
            quiz: quizQuestions,
            passing_score: 70,
          }),
        }
      );

      const data = await response.json();
      if (!response.ok) throw new Error(data.error);

      console.log('Quiz generated and saved successfully');
      setQuizGenerated(true);
      setQuizQuestionCount(quizQuestions.length);
    } catch (error) {
      console.error('Error generating quiz:', error);
      setQuizGenerated(false);
    }
  };

  const handlePdfUpload = async () => {
    if (!pdfFile || !savedSubModuleId) {
      alert('Please save the sub-module first and select a PDF file');
      return;
    }

    setUploadingPdf(true);
    try {
      const fileExt = pdfFile.name.split('.').pop();
      const fileName = `${savedSubModuleId}-${Date.now()}.${fileExt}`;
      const filePath = `${fileName}`;

      const { data: uploadData, error: uploadError } = await supabase.storage
        .from('lesson-pdfs')
        .upload(filePath, pdfFile, {
          cacheControl: '3600',
          upsert: false
        });

      if (uploadError) {
        throw uploadError;
      }

      const { data: { publicUrl } } = supabase.storage
        .from('lesson-pdfs')
        .getPublicUrl(filePath);

      const { error: updateError } = await supabase
        .from('sub_modules')
        .update({
          pdf_url: publicUrl,
          pdf_file_name: pdfFile.name,
          pdf_uploaded_at: new Date().toISOString()
        })
        .eq('id', savedSubModuleId);

      if (updateError) {
        throw updateError;
      }

      setPdfUrl(publicUrl);
      alert('PDF uploaded successfully!');
    } catch (error) {
      console.error('Error uploading PDF:', error);
      alert(`Failed to upload PDF: ${error.message || 'Unknown error'}`);
    } finally {
      setUploadingPdf(false);
    }
  };

  const handleGeneratePPT = async () => {
    if (!savedSubModuleId) {
      alert('Please save the sub-module first before generating PPT');
      return;
    }

    setGeneratingPpt(true);
    try {
      const adminToken = localStorage.getItem('admin_token');

      if (!adminToken) {
        throw new Error('No admin token found');
      }

      console.log('Generating PPT for sub-module:', savedSubModuleId);
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/generate-ppt`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            subModuleId: savedSubModuleId,
            content: generatedContent,
            description: title,
            gammaApiKey: import.meta.env.VITE_GAMMA_AI_API_KEY,
          }),
        }
      );

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || 'Failed to generate PPT');
      }

      console.log('PPT generation started:', data);
      setPptPolling(true);
    } catch (error) {
      console.error('Error generating PPT:', error);
      alert(`Failed to start PPT generation: ${error.message || 'Unknown error'}`);
      setGeneratingPpt(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[60]">
      <div className="bg-white rounded-xl shadow-xl max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6">
        <div className="flex justify-between items-center mb-4">
          <h3 className="text-xl font-bold text-gray-900">
            {step === 'type' && 'Select Sub-Module Type'}
            {step === 'content' && 'Create Sub-Module'}
            {step === 'preview' && 'Preview & Confirm'}
          </h3>
          <button onClick={onClose} className="text-gray-500 hover:text-gray-700">
            <X className="w-6 h-6" />
          </button>
        </div>

        {step === 'type' && (
          <div className="grid grid-cols-2 gap-4">
            <button
              onClick={() => handleTypeSelect('manual')}
              className="p-6 border-2 border-gray-200 rounded-lg hover:border-blue-500 hover:bg-blue-50 transition"
            >
              <FileText className="w-8 h-8 text-blue-600 mx-auto mb-2" />
              <p className="font-medium text-gray-900">Manual Text</p>
              <p className="text-sm text-gray-500 mt-1">Paste or type content</p>
            </button>
            <button
              onClick={() => handleTypeSelect('audio')}
              className="p-6 border-2 border-gray-200 rounded-lg hover:border-green-500 hover:bg-green-50 transition"
            >
              <Mic className="w-8 h-8 text-green-600 mx-auto mb-2" />
              <p className="font-medium text-gray-900">Audio Class</p>
              <p className="text-sm text-gray-500 mt-1">Text-to-speech via ElevenLabs</p>
            </button>
            <button
              onClick={() => handleTypeSelect('video')}
              className="p-6 border-2 border-gray-200 rounded-lg hover:border-red-500 hover:bg-red-50 transition"
            >
              <Video className="w-8 h-8 text-red-600 mx-auto mb-2" />
              <p className="font-medium text-gray-900">Video URL</p>
              <p className="text-sm text-gray-500 mt-1">Embed video link</p>
            </button>
            <button
              onClick={() => handleTypeSelect('ai_generated')}
              className="p-6 border-2 border-gray-200 rounded-lg hover:border-purple-500 hover:bg-purple-50 transition"
            >
              <Sparkles className="w-8 h-8 text-purple-600 mx-auto mb-2" />
              <p className="font-medium text-gray-900">AI Generated</p>
              <p className="text-sm text-gray-500 mt-1">Generate with OpenAI</p>
            </button>
          </div>
        )}

        {step === 'content' && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">Title</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                placeholder="Enter sub-module title"
              />
            </div>

            {type === 'ai_generated' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  AI Prompt
                </label>
                <textarea
                  value={aiPrompt}
                  onChange={(e) => setAiPrompt(e.target.value)}
                  rows={6}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="Describe what you want the AI to generate..."
                />
              </div>
            )}

            {(type === 'manual' || type === 'audio') && (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-2">
                    {type === 'audio' ? 'Text (will be converted to audio)' : 'Content'}
                  </label>
                  <textarea
                    value={content}
                    onChange={(e) => setContent(e.target.value)}
                    rows={10}
                    className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    placeholder="Enter content here..."
                  />
                </div>

                {type === 'manual' && (
                  <div className="border-t border-gray-200 pt-4">
                    <label className="block text-sm font-medium text-gray-700 mb-2">
                      <Upload className="w-4 h-4 inline mr-2" />
                      Upload PDF (Optional)
                    </label>
                    <input
                      type="file"
                      accept=".pdf"
                      onChange={(e) => setPdfFile(e.target.files?.[0] || null)}
                      className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                    />
                    {pdfFile && (
                      <p className="text-sm text-gray-600 mt-2">
                        Selected: {pdfFile.name} ({(pdfFile.size / 1024 / 1024).toFixed(2)} MB)
                      </p>
                    )}
                  </div>
                )}
              </>
            )}

            {type === 'video' && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  Video URL
                </label>
                <input
                  type="url"
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                  placeholder="https://youtube.com/watch?v=..."
                />
              </div>
            )}

            <div className="flex gap-3">
              <button
                onClick={() => setStep('type')}
                className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                disabled={loading}
              >
                Back
              </button>
              <button
                onClick={handleGenerate}
                disabled={loading}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
              >
                {loading ? (
                  <>
                    <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                    {type === 'manual' ? 'Saving...' : type === 'ai_generated' || type === 'audio' ? 'Generating...' : 'Processing...'}
                  </>
                ) : (
                  <>
                    {type === 'manual' ? (
                      <>
                        <Check className="w-4 h-4" />
                        Save Lesson
                      </>
                    ) : (
                      <>
                        <Eye className="w-4 h-4" />
                        Preview
                      </>
                    )}
                  </>
                )}
              </button>
            </div>
          </div>
        )}

        {step === 'preview' && (
          <div className="space-y-4">
            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
              <h4 className="font-medium text-gray-900 mb-2">Title</h4>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                disabled={!!savedSubModuleId}
              />
            </div>

            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
              <h4 className="font-medium text-gray-900 mb-2">Type</h4>
              <p className="text-gray-700 capitalize">{type.replace('_', ' ')}</p>
            </div>

            {audioUrl && (
              <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
                <h4 className="font-medium text-gray-900 mb-2">Audio Preview</h4>
                <audio controls className="w-full" src={audioUrl}>
                  Your browser does not support the audio element.
                </audio>
              </div>
            )}

            <div className="bg-gray-50 rounded-lg p-4 border border-gray-200">
              <h4 className="font-medium text-gray-900 mb-2">Content (Editable)</h4>
              <textarea
                value={generatedContent}
                onChange={(e) => setGeneratedContent(e.target.value)}
                rows={12}
                className="w-full px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500"
                disabled={!!savedSubModuleId}
              />
            </div>

            {savedSubModuleId && !quizGenerated && (
              <div className="bg-blue-50 rounded-lg p-4 border-2 border-blue-200">
                <div className="flex items-center gap-2 text-blue-700 mb-2">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-blue-700"></div>
                  <h4 className="font-medium">Generating Quiz...</h4>
                </div>
                <p className="text-sm text-blue-600">Please wait while we create quiz questions from the content.</p>
              </div>
            )}

            {savedSubModuleId && quizGenerated && (
              <div className="bg-green-50 rounded-lg p-4 border-2 border-green-200">
                <div className="flex items-center gap-2 text-green-700 mb-2">
                  <Check className="w-5 h-5" />
                  <h4 className="font-medium">Sub-Module & Quiz Saved Successfully!</h4>
                </div>
                <p className="text-sm text-green-600">Quiz with {quizQuestionCount} questions created. You can now generate a PPT presentation or close this window.</p>
              </div>
            )}

            {generatingPpt && pptPolling && (
              <div className="bg-yellow-50 rounded-lg p-4 border-2 border-yellow-200">
                <div className="flex items-center gap-2 text-yellow-700 mb-2">
                  <div className="animate-spin rounded-full h-5 w-5 border-b-2 border-yellow-700"></div>
                  <h4 className="font-medium">Generating PPT with Gamma AI...</h4>
                </div>
                <p className="text-sm text-yellow-600">This usually takes 2-3 minutes. The presentation will appear here when ready. You can continue editing the content above while waiting.</p>
              </div>
            )}

            {pptUrl && (
              <div className="bg-blue-50 rounded-lg p-4 border-2 border-blue-200">
                <div className="flex items-center gap-2 text-blue-700 mb-2">
                  <Presentation className="w-5 h-5" />
                  <h4 className="font-medium">PPT Generated Successfully!</h4>
                </div>
                <a
                  href={pptUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
                >
                  <Eye className="w-4 h-4" />
                  Preview & Edit Presentation
                </a>
              </div>
            )}

            {type === 'manual' && savedSubModuleId && pdfFile && !pdfUrl && (
              <div className="bg-purple-50 rounded-lg p-4 border-2 border-purple-200">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="font-medium text-purple-700 mb-1">PDF Ready to Upload</h4>
                    <p className="text-sm text-purple-600">{pdfFile.name}</p>
                  </div>
                  <button
                    onClick={handlePdfUpload}
                    disabled={uploadingPdf}
                    className="px-4 py-2 bg-purple-600 text-white rounded-lg hover:bg-purple-700 disabled:opacity-50 flex items-center gap-2"
                  >
                    {uploadingPdf ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        Uploading...
                      </>
                    ) : (
                      <>
                        <Upload className="w-4 h-4" />
                        Upload PDF
                      </>
                    )}
                  </button>
                </div>
              </div>
            )}

            {pdfUrl && type === 'manual' && (
              <div className="bg-green-50 rounded-lg p-4 border-2 border-green-200">
                <div className="flex items-center gap-2 text-green-700 mb-2">
                  <FileText className="w-5 h-5" />
                  <h4 className="font-medium">PDF Uploaded Successfully!</h4>
                </div>
                <a
                  href={pdfUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
                >
                  <Eye className="w-4 h-4" />
                  View PDF
                </a>
              </div>
            )}

            <div className="flex gap-3">
              {!savedSubModuleId && (
                <>
                  <button
                    onClick={() => {
                      setStep('content');
                      setGeneratedContent('');
                      setAudioUrl(null);
                    }}
                    className="flex-1 px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50"
                    disabled={loading}
                  >
                    Back
                  </button>
                  <button
                    onClick={handleSave}
                    disabled={loading}
                    className="flex-1 px-4 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700 disabled:opacity-50 flex items-center justify-center gap-2"
                  >
                    {loading ? (
                      <>
                        <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                        Saving...
                      </>
                    ) : (
                      <>
                        <Check className="w-4 h-4" />
                        Save Sub-Module
                      </>
                    )}
                  </button>
                </>
              )}
              {savedSubModuleId && quizGenerated && !pptUrl && (
                <button
                  onClick={handleGeneratePPT}
                  disabled={generatingPpt}
                  className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {generatingPpt ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      Generating PPT...
                    </>
                  ) : (
                    <>
                      <Presentation className="w-4 h-4" />
                      Generate PPT with Gamma AI
                    </>
                  )}
                </button>
              )}
              {savedSubModuleId && quizGenerated && pptUrl && (
                <button
                  onClick={handleGeneratePPT}
                  disabled={generatingPpt}
                  className="flex-1 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 disabled:opacity-50 flex items-center justify-center gap-2"
                >
                  {generatingPpt ? (
                    <>
                      <div className="animate-spin rounded-full h-4 w-4 border-b-2 border-white"></div>
                      Regenerating PPT...
                    </>
                  ) : (
                    <>
                      <Presentation className="w-4 h-4" />
                      Regenerate PPT
                    </>
                  )}
                </button>
              )}
              {savedSubModuleId && quizGenerated && (
                <button
                  onClick={() => {
                    onSuccess();
                    onClose();
                  }}
                  className="px-6 py-2 bg-green-600 text-white rounded-lg hover:bg-green-700"
                >
                  Done
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
