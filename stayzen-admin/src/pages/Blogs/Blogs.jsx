import React, { useState, useEffect } from 'react';
import './Blogs.css';
import { db, storage } from '../../firebase';
import { collection, onSnapshot, query, orderBy, addDoc, deleteDoc, doc, updateDoc } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL } from 'firebase/storage';
import { Plus, Trash2, Image as ImageIcon, Loader2, BookOpen, Edit2, PlusCircle, X } from 'lucide-react';

const emptySection = () => ({ subHeading: '', passage: '', sideImageFile: null, sideImageUrl: '' });

const Blogs = () => {
    const [blogs, setBlogs] = useState([]);
    const [loading, setLoading] = useState(true);
    const [showForm, setShowForm] = useState(false);
    const [uploading, setUploading] = useState(false);
    const [isEditing, setIsEditing] = useState(false);
    const [editingId, setEditingId] = useState(null);
    const [newBlog, setNewBlog] = useState({
        title: '',
        content: '',
        imageFile: null,
        imageUrl: '',
        sections: [emptySection()],
        metaTitle: '',
        metaDescription: '',
        metaKeywords: ''
    });

    useEffect(() => {
        const q = query(collection(db, 'blogs'), orderBy('createdAt', 'desc'));
        const unsubscribe = onSnapshot(q, (snapshot) => {
            const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
            setBlogs(data.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
            setLoading(false);

            data.forEach(async (blog) => {
                if (blog.title && !blog.slug) {
                    const slug = blog.title.toLowerCase().trim()
                        .replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');
                    try { await updateDoc(doc(db, 'blogs', blog.id), { slug }); }
                    catch (err) { console.error("Migration error:", err); }
                }
            });
        });
        return () => unsubscribe();
    }, []);

    const updateSection = (idx, field, value) => {
        const secs = [...newBlog.sections];
        secs[idx] = { ...secs[idx], [field]: value };
        setNewBlog({ ...newBlog, sections: secs });
    };

    const addSection = () => setNewBlog({ ...newBlog, sections: [...newBlog.sections, emptySection()] });

    const removeSection = (idx) => {
        const secs = newBlog.sections.filter((_, i) => i !== idx);
        setNewBlog({ ...newBlog, sections: secs.length ? secs : [emptySection()] });
    };

    const handleImageChange = (e) => {
        if (e.target.files[0]) setNewBlog({ ...newBlog, imageFile: e.target.files[0] });
    };

    const handleEdit = (blog) => {
        setNewBlog({
            title: blog.title,
            content: blog.content || '',
            imageUrl: blog.imageUrl,
            imageFile: null,
            sections: blog.sections?.length
                ? blog.sections.map(s => ({ ...s, sideImageFile: null }))
                : [emptySection()],
            metaTitle: blog.metaTitle || '',
            metaDescription: blog.metaDescription || '',
            metaKeywords: blog.metaKeywords || ''
        });
        setEditingId(blog.id);
        setIsEditing(true);
        setShowForm(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
    };

    const resetForm = () => {
        setNewBlog({
            title: '',
            content: '',
            imageFile: null,
            imageUrl: '',
            sections: [emptySection()],
            metaTitle: '',
            metaDescription: '',
            metaKeywords: ''
        });
        setEditingId(null);
        setIsEditing(false);
    };

    const handleSave = async (e) => {
        e.preventDefault();
        setUploading(true);
        try {
            const slug = newBlog.title.toLowerCase().trim()
                .replace(/[^\w\s-]/g, '').replace(/[\s_-]+/g, '-').replace(/^-+|-+$/g, '');

            let finalImageUrl = newBlog.imageUrl;
            if (newBlog.imageFile) {
                const storRef = ref(storage, `blogs/${Date.now()}_${newBlog.imageFile.name}`);
                const snap = await uploadBytes(storRef, newBlog.imageFile);
                finalImageUrl = await getDownloadURL(snap.ref);
            }

            const processedSections = await Promise.all(
                newBlog.sections.map(async (sec) => {
                    let sideImageUrl = sec.sideImageUrl || '';
                    if (sec.sideImageFile) {
                        const storRef = ref(storage, `blogs/sections/${Date.now()}_${sec.sideImageFile.name}`);
                        const snap = await uploadBytes(storRef, sec.sideImageFile);
                        sideImageUrl = await getDownloadURL(snap.ref);
                    }
                    return { subHeading: sec.subHeading, passage: sec.passage, sideImageUrl };
                })
            );

            const payload = {
                title: newBlog.title,
                slug,
                content: newBlog.content,
                imageUrl: finalImageUrl,
                sections: processedSections,
                metaTitle: newBlog.metaTitle,
                metaDescription: newBlog.metaDescription,
                metaKeywords: newBlog.metaKeywords,
                updatedAt: new Date().toISOString()
            };

            if (isEditing) {
                await updateDoc(doc(db, 'blogs', editingId), payload);
            } else {
                if (!newBlog.imageFile && !newBlog.imageUrl) { alert("Please select a cover image."); setUploading(false); return; }
                await addDoc(collection(db, 'blogs'), { ...payload, createdAt: new Date().toISOString(), status: 'published' });
            }

            resetForm();
            setShowForm(false);
        } catch (err) {
            console.error(err);
            alert("Failed to save blog.");
        } finally { setUploading(false); }
    };

    const handleDelete = async (id) => {
        if (window.confirm("Delete this blog?")) {
            try { await deleteDoc(doc(db, 'blogs', id)); }
            catch (err) { console.error(err); }
        }
    };

    return (
        <div className="Blogs-blogs-admin">
            <div className="Blogs-page-header">
                <div className="Blogs-header-info">
                    <h1>Szen Blogs Portal</h1>
                    <p>Manage cinematic blog content and SEO metadata for the users website.</p>
                </div>
                <button 
                    className={`Blogs-add-blog-trigger ${showForm ? 'Blogs-active' : ''}`}
                    onClick={() => { setShowForm(!showForm); resetForm(); }}
                >
                    {showForm ? <><X size={18} /> Cancel</> : <><Plus size={18} /> Create New Blog</>}
                </button>
            </div>

            {showForm && (
                <div className="Blogs-blog-form-card">
                    <form onSubmit={handleSave}>
                        <div className="Blogs-form-grid">
                            <div className="Blogs-form-section">
                                <div className="Blogs-section-header"><BookOpen size={18} /> <h3>Basic Information</h3></div>
                                <div className="Blogs-field">
                                    <label>Blog Title</label>
                                    <input 
                                        type="text" 
                                        required 
                                        value={newBlog.title} 
                                        onChange={e => setNewBlog({...newBlog, title: e.target.value})} 
                                        placeholder="Enter blog title..."
                                    />
                                </div>
                                <div className="Blogs-field">
                                    <label>Cover Image</label>
                                    <div className="Blogs-image-upload-box">
                                        <input type="file" id="coverImage" hidden onChange={handleImageChange} accept="image/*" />
                                        <label htmlFor="coverImage" className="Blogs-upload-label">
                                            {newBlog.imageFile ? <span className="Blogs-file-name">{newBlog.imageFile.name}</span> : 
                                             newBlog.imageUrl ? <img src={newBlog.imageUrl} alt="preview" className="Blogs-upload-preview" /> :
                                             <><ImageIcon size={24} /> <span>Upload Cover Image</span></>}
                                        </label>
                                    </div>
                                </div>
                            </div>

                            <div className="Blogs-form-section">
                                <div className="Blogs-section-header"><PlusCircle size={18} /> <h3>SEO & Meta</h3></div>
                                <div className="Blogs-field">
                                    <label>Meta Title</label>
                                    <input type="text" value={newBlog.metaTitle} onChange={e => setNewBlog({...newBlog, metaTitle: e.target.value})} placeholder="SEO Title..." />
                                </div>
                                <div className="Blogs-field">
                                    <label>Meta Keywords</label>
                                    <input type="text" value={newBlog.metaKeywords} onChange={e => setNewBlog({...newBlog, metaKeywords: e.target.value})} placeholder="Keywords (comma separated)..." />
                                </div>
                                <div className="Blogs-field">
                                    <label>Meta Description</label>
                                    <textarea value={newBlog.metaDescription} onChange={e => setNewBlog({...newBlog, metaDescription: e.target.value})} placeholder="Brief SEO description..." rows={2} />
                                </div>
                            </div>
                        </div>

                        <div className="Blogs-form-section Blogs-full-width">
                            <div className="Blogs-section-header">
                                <BookOpen size={18} /> 
                                <h3>Blog Content Sections</h3>
                                <button type="button" className="Blogs-add-sec-btn" onClick={addSection}><PlusCircle size={14} /> Add Section</button>
                            </div>

                            <div className="Blogs-sections-stack">
                                {newBlog.sections.map((sec, idx) => (
                                    <div key={idx} className="Blogs-section-editor-card">
                                        <div className="Blogs-editor-header">
                                            <span>Section {idx + 1}</span>
                                            <button type="button" className="Blogs-remove-sec" onClick={() => removeSection(idx)}><Trash2 size={14} /></button>
                                        </div>
                                        <div className="Blogs-editor-body">
                                            <div className="Blogs-editor-left">
                                                <input 
                                                    type="text" 
                                                    value={sec.subHeading} 
                                                    onChange={e => updateSection(idx, 'subHeading', e.target.value)} 
                                                    placeholder="Sub-heading..." 
                                                />
                                                <textarea 
                                                    value={sec.passage} 
                                                    onChange={e => updateSection(idx, 'passage', e.target.value)} 
                                                    placeholder="Write section content..." 
                                                    rows={4}
                                                />
                                            </div>
                                            <div className="Blogs-editor-right">
                                                <input 
                                                    type="file" 
                                                    id={`secImg-${idx}`} 
                                                    hidden 
                                                    onChange={e => updateSection(idx, 'sideImageFile', e.target.files[0])} 
                                                    accept="image/*" 
                                                />
                                                <label htmlFor={`secImg-${idx}`} className="Blogs-sec-img-box">
                                                    {sec.sideImageFile ? <span className="Blogs-file-info">Selected</span> : 
                                                     sec.sideImageUrl ? <img src={sec.sideImageUrl} alt="sec preview" className="Blogs-sec-preview" /> :
                                                     <><ImageIcon size={18} /> <span>Side Image</span></>}
                                                </label>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </div>

                        <div className="Blogs-form-actions">
                            <button type="submit" className="Blogs-submit-blog-btn" disabled={uploading}>
                                {uploading ? <><Loader2 size={18} className="Blogs-spin" /> Saving...</> : 
                                 isEditing ? 'Update Blog' : 'Publish Blog'}
                            </button>
                        </div>
                    </form>
                </div>
            )}

            <div className="Blogs-blogs-list-grid">
                {loading ? (
                    <div className="Blogs-blog-loader">
                        <Loader2 size={40} className="Blogs-spin" />
                        <p>Syncing Blogs...</p>
                    </div>
                ) : blogs.length > 0 ? (
                    blogs.map((blog) => (
                        <div key={blog.id} className="Blogs-blog-card">
                            <div className="Blogs-card-image">
                                <img src={blog.imageUrl} alt={blog.title} />
                                <div className="Blogs-card-overlay">
                                    <button className="Blogs-edit-icon" onClick={() => handleEdit(blog)}><Edit2 size={18} /></button>
                                    <button className="Blogs-delete-icon" onClick={() => handleDelete(blog.id)}><Trash2 size={18} /></button>
                                </div>
                            </div>
                            <div className="Blogs-card-content">
                                <span className="Blogs-blog-date">{blog.createdAt ? new Date(blog.createdAt).toLocaleDateString() : 'Draft'}</span>
                                <h3>{blog.title}</h3>
                                <p>{blog.metaDescription || 'No description provided.'}</p>
                            </div>
                        </div>
                    ))
                ) : (
                    <div className="Blogs-empty-state">
                        <BookOpen size={48} />
                        <p>No blogs found. Start by creating one!</p>
                    </div>
                )}
            </div>
        </div>
    );
};

export default Blogs;
